import mongoose from 'mongoose';


const progressSchema = new mongoose.Schema({
  topic_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Topic',
    required: true
  },
  completed_activities: [String],
  completed: {
    type: Boolean,
    default: false
  }
});

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Email inválido']
  },
  username: {
    type: String,
    required: true,
    minlength: 5,
    unique: true
  },
  password: {
    type: String,
    required: true
  },
  role: {
      type: String,
      enum: ['user', 'admin'], // Solo permite estos dos valores
      default: 'user'         // Por defecto, todos son 'user'
    },
    is_active: {
      type: Boolean,
      default: true           // Por defecto, todos están activos
    },
  age:{
    type: Number,
    required: true
  },
  is_active: {
    type: Boolean,
    default: true
  },
  progress: [progressSchema],
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  },
  progress_summary: {
    total_topics: { type: Number, default: 0 },
    completed_topics: { type: Number, default: 0 },
    total_activities: { type: Number, default: 0 },
    completed_activities: { type: Number, default: 0 },
    overall_progress: { type: Number, default: 0 },
    total_points: { type: Number, default: 0 }
  }
},

{
  timestamps: true
});


// Índices para búsquedas eficientes

userSchema.index({ current_level: 1 });
userSchema.index({ is_active: 1 });
userSchema.index({ role: 1 });
userSchema.index({ 'progress_summary.overall_progress': -1 });


export default mongoose.model('User', userSchema);