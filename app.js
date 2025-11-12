import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import progressRoutes from './routes/progress.js';
import userRoutes from './routes/users.js';

// Cargar variables de entorno
dotenv.config();

const app = express();

// Middleware
app.use(express.json());

// Conexión a MongoDB
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('✅ Conectado a MongoDB Atlas'))
  .catch(err => console.error('❌ Error de conexión a MongoDB:', err));

// Rutas
const API_PREFIX = process.env.API_PREFIX || '/api';
app.use(`${API_PREFIX}/progress`, progressRoutes);
app.use(`${API_PREFIX}/users`, userRoutes);

// Ruta de salud
app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'API funcionando correctamente',
    environment: process.env.NODE_ENV,
    timestamp: new Date().toISOString()
  });
});

// Ruta principal
app.get('/', (req, res) => {
  res.json({ 
    message: 'API de Seguimiento de Progreso',
    version: '1.0.0',
    documentation: `${API_PREFIX}/docs`
  });
});

// Manejo de errores 404
app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Manejo global de errores
app.use((error, req, res, next) => {
  console.error('Error global:', error);
  res.status(500).json({ 
    error: process.env.NODE_ENV === 'development' ? error.message : 'Error interno del servidor'
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Servidor ejecutándose en puerto ${PORT}`);
  console.log(`🌍 Entorno: ${process.env.NODE_ENV}`);
  console.log(`📚 API Base: http://localhost:${PORT}${API_PREFIX}`);
});