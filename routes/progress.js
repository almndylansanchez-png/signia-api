import express from 'express';
import Topic from '../models/Topic.js';
import User from '../models/User.js';

const router = express.Router();

// Marcar actividad como completada
router.post('/users/:userId/complete-activity', async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { topic_id, activity_id } = req.body;

    // Validaciones
    if (!topic_id || !activity_id) {
      return res.status(400).json({ error: 'topic_id y activity_id son requeridos' });
    }

    // Verificar que el tema y la actividad existen
    const topic = await Topic.findOne({ _id: topic_id, 'activities.activity_id': activity_id });
    if (!topic) {
      return res.status(404).json({ error: 'Actividad o tema no encontrado' });
    }

    // Buscar el usuario
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    // Buscar el progreso del usuario en el tema
    let topicProgress = user.progress.find(p => p.topic_id.equals(topic_id));

    if (!topicProgress) {
      // Crear nuevo progreso para el tema
      topicProgress = {
        topic_id,
        completed_activities: [activity_id],
        completed: false
      };
      user.progress.push(topicProgress);
    } else {
      // Evitar duplicados en completed_activities
      if (!topicProgress.completed_activities.includes(activity_id)) {
        topicProgress.completed_activities.push(activity_id);
      }
    }

    // Verificar si se completaron todas las actividades del tema
    const topicActivities = topic.activities.map(a => a.activity_id);
    const allCompleted = topicActivities.every(activity => 
      topicProgress.completed_activities.includes(activity)
    );
    topicProgress.completed = allCompleted;

    // Guardar el usuario
    await user.save();

    res.json({
      success: true,
      completed: topicProgress.completed,
      completed_activities: topicProgress.completed_activities,
      progress: {
        completed: topicProgress.completed_activities.length,
        total: topicActivities.length,
        percentage: Math.round((topicProgress.completed_activities.length / topicActivities.length) * 100)
      },
      message: allCompleted ? 
        '🎉 ¡Tema completado!' : 
        `Actividad completada: ${topicProgress.completed_activities.length}/${topicActivities.length}`
    });
  } catch (error) {
    next(error);
  }
});

// Obtener progreso del usuario en un tema
router.get('/users/:userId/progress/:topicId', async (req, res, next) => {
  try {
    const { userId, topicId } = req.params;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    const topic = await Topic.findById(topicId);
    if (!topic) {
      return res.status(404).json({ error: 'Tema no encontrado' });
    }

    const topicProgress = user.progress.find(p => p.topic_id.equals(topicId));
    const totalActivities = topic.activities.length;

    if (!topicProgress) {
      return res.json({
        completed: false,
        completed_activities: [],
        progress: {
          completed: 0,
          total: totalActivities,
          percentage: 0
        }
      });
    }

    res.json({
      completed: topicProgress.completed,
      completed_activities: topicProgress.completed_activities,
      progress: {
        completed: topicProgress.completed_activities.length,
        total: totalActivities,
        percentage: Math.round((topicProgress.completed_activities.length / totalActivities) * 100)
      }
    });
  } catch (error) {
    next(error);
  }
});

// Obtener todos los temas con progreso del usuario
router.get('/users/:userId/topics', async (req, res, next) => {
  try {
    const { userId } = req.params;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    const topics = await Topic.find().sort({ level: 1 });

    const topicsWithProgress = topics.map(topic => {
      const topicProgress = user.progress.find(p => p.topic_id.equals(topic._id));
      const completedCount = topicProgress?.completed_activities.length || 0;
      const totalActivities = topic.activities.length;
      
      return {
        _id: topic._id,
        name: topic.name,
        level: topic.level,
        activities: topic.activities,
        completed: topicProgress?.completed || false,
        completed_activities: topicProgress?.completed_activities || [],
        progress: {
          completed: completedCount,
          total: totalActivities,
          percentage: Math.round((completedCount / totalActivities) * 100)
        },
        is_locked: topic.level > 1 // Ejemplo: niveles superiores podrían estar bloqueados
      };
    });

    res.json({
      user_id: userId,
      total_topics: topics.length,
      completed_topics: topicsWithProgress.filter(t => t.completed).length,
      topics: topicsWithProgress
    });
  } catch (error) {
    next(error);
  }
});

// Resetear progreso de un tema
router.delete('/users/:userId/progress/:topicId', async (req, res, next) => {
  try {
    const { userId, topicId } = req.params;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    // Eliminar el progreso del tema
    user.progress = user.progress.filter(p => !p.topic_id.equals(topicId));
    await user.save();

    res.json({ 
      success: true,
      message: 'Progreso reseteado exitosamente' 
    });
  } catch (error) {
    next(error);
  }
});



export default router;