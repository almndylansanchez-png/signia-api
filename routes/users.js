import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { authenticateToken, requireAdmin, requireAdminOrSelf } from '../middleware/auth.js';

const router = express.Router();

// Aplicar autenticación a todas las rutas
//router.use(authenticateToken);

// Obtener todos los usuarios (solo admin)
router.get('/', requireAdmin, async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const users = await User.find()
      .select('-password')
      .skip(skip)
      .limit(limit)
      .sort({ created_at: -1 });

    const total = await User.countDocuments();
    const totalPages = Math.ceil(total / limit);

    res.json({
      success: true,
      data: users,
      pagination: {
        current: page,
        total: totalPages,
        count: users.length,
        total_records: total
      }
    });
  } catch (error) {
    next(error);
  }
});

// Obtener usuario por ID (admin o el propio usuario)
router.get('/:id', requireAdminOrSelf, async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    res.json({
      success: true,
      data: user
    });
  } catch (error) {
    next(error);
  }
});

// Crear nuevo usuario
router.post('/', async (req, res, next) => {
  try {
    const { name, username, email, password, age } = req.body;

    // Validaciones
    if (!name || !username || !email || !password || !age) {
      return res.status(400).json({ 
        error: 'name, username, email, password y age son requeridos' 
      });
    }

    // Verificar si el usuario ya existe
    const existingUser = await User.findOne({
      $or: [{ email }, { username }]
    });

    if (existingUser) {
      return res.status(400).json({ error: 'El nombre de usuario o el email ya existe' });
    }

    // Hash de la contraseña
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Crear usuario (¡ESTA ES LA LÓGICA CORREGIDA!)
    const user = new User({
      name, // Se usa 'name' que viene del body
      username,
      email,
      password: hashedPassword,
      age, // Se añade 'age' que es requerido
      role: 'user' // Se asigna 'user' por defecto
    });

    await user.save();
    
    // Se quita la contraseña de la respuesta para más seguridad
    const userResponse = user.toObject();
    delete userResponse.password;

    res.status(201).json({
      success: true,
      message: 'Usuario creado exitosamente',
      data: userResponse
    });
  } catch (error) {
    next(error);
  }
});
// Actualizar usuario (admin o el propio usuario)
router.put('/:id', requireAdminOrSelf, async (req, res, next) => {
  try {
    const { username, email, full_name, current_level, is_active, progress_summary, role } = req.body;
    
    // Si no es admin, no puede cambiar ciertos campos
    const updateData = {};
    
    if (username) updateData.username = username;
    if (email) updateData.email = email;
    if (full_name) updateData.full_name = full_name;
    
    // Solo admin puede cambiar estos campos
    if (req.user.role === 'admin') {
      if (current_level !== undefined) updateData.current_level = current_level;
      if (is_active !== undefined) updateData.is_active = is_active;
      if (progress_summary) updateData.progress_summary = progress_summary;
      if (role) updateData.role = role;
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    res.json({
      success: true,
      message: 'Usuario actualizado exitosamente',
      data: user
    });
  } catch (error) {
    next(error);
  }
});

// Actualizar contraseña (admin o el propio usuario)
router.patch('/:id/password', requireAdminOrSelf, async (req, res, next) => {
  try {
    const { current_password, new_password } = req.body;

    if (!new_password) {
      return res.status(400).json({ 
        error: 'new_password es requerido' 
      });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    // Si no es admin, verificar contraseña actual
    if (req.user.role !== 'admin') {
      if (!current_password) {
        return res.status(400).json({ 
          error: 'current_password es requerido para usuarios no administradores' 
        });
      }

      const isValidPassword = await bcrypt.compare(current_password, user.password);
      if (!isValidPassword) {
        return res.status(401).json({ error: 'Contraseña actual incorrecta' });
      }
    }

    // Hash de la nueva contraseña
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(new_password, saltRounds);

    user.password = hashedPassword;
    await user.save();

    res.json({
      success: true,
      message: 'Contraseña actualizada exitosamente'
    });
  } catch (error) {
    next(error);
  }
});

// Eliminar usuario (solo admin)
router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    res.json({
      success: true,
      message: 'Usuario eliminado exitosamente'
    });
  } catch (error) {
    next(error);
  }
});

// Buscar usuarios (solo admin)
router.get('/search/:query', requireAdmin, async (req, res, next) => {
  try {
    const { query } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const searchFilter = {
      $or: [
        { username: { $regex: query, $options: 'i' } },
        { email: { $regex: query, $options: 'i' } },
        { full_name: { $regex: query, $options: 'i' } }
      ]
    };

    const users = await User.find(searchFilter)
      .select('-password')
      .skip(skip)
      .limit(limit)
      .sort({ created_at: -1 });

    const total = await User.countDocuments(searchFilter);
    const totalPages = Math.ceil(total / limit);

    res.json({
      success: true,
      data: users,
      pagination: {
        current: page,
        total: totalPages,
        count: users.length,
        total_records: total,
        query: query
      }
    });
  } catch (error) {
    next(error);
  }
});

// Obtener estadísticas de usuarios (solo admin)
router.get('/admin/stats', requireAdmin, async (req, res, next) => {
  try {
    const totalUsers = await User.countDocuments();
    const activeUsers = await User.countDocuments({ is_active: true });
    const usersByLevel = await User.aggregate([
      {
        $group: {
          _id: '$current_level',
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    const usersByRole = await User.aggregate([
      {
        $group: {
          _id: '$role',
          count: { $sum: 1 }
        }
      }
    ]);

    const recentUsers = await User.find()
      .select('-password')
      .sort({ created_at: -1 })
      .limit(5);

    res.json({
      success: true,
      data: {
        total_users: totalUsers,
        active_users: activeUsers,
        inactive_users: totalUsers - activeUsers,
        users_by_level: usersByLevel,
        users_by_role: usersByRole,
        recent_users: recentUsers
      }
    });
  } catch (error) {
    next(error);
  }
});

// Obtener mi propio perfil (sin necesidad de ID)
router.get('/profile/me', async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    
    res.json({
      success: true,
      data: user
    });
  } catch (error) {
    next(error);
  }
});

// Nuevo Endpoint para el inicio de sesión
// POST /api/users/login (o simplemente /login si usas un router de auth)
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // 1. Verificar si se proporcionaron credenciales
    if (!email || !password) {
      return res.status(400).json({ 
        error: 'El nombre de usuario/email y la contraseña son requeridos' 
      });
    }

    // 2. Buscar el usuario por username o email
    const user = await User.findOne({
      $or: [{ email: email }, { username: email }]
    });

    if (!user) {
      // Usamos un mensaje genérico para no dar pistas
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    // 3. Comparar la contraseña hasheada
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    // 4. Generar el Token JWT
    // Necesitarás una clave secreta (ej: process.env.JWT_SECRET)
    const secret = process.env.JWT_SECRET || 'mi_clave_secreta_fuerte'; // Usa una variable de entorno REAL
    const token = jwt.sign(
      { _id: user._id, role: user.role }, // Payload del token
      secret,
      { expiresIn: '1d' } // Expira en 1 día
    );

    // 5. Respuesta exitosa
    // Limpia la contraseña antes de enviar la respuesta
    const userResponse = user.toObject();
    delete userResponse.password;

    res.json({
      success: true,
      message: 'Inicio de sesión exitoso',
      token: token, // Envía el token al cliente
      user: userResponse
    });
  } catch (error) {
    next(error);
  }
});

export default router;