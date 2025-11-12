import mongoose from 'mongoose';

const activitySchema = new mongoose.Schema({
  activity_id: {
    type: String,
    required: true,
    unique: true
  },
  name: {
    type: String,
    required: true
  },
  description: String
});

const topicSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  level: {
    type: Number,
    required: true
  },
  activities: [activitySchema]
});

export default mongoose.model('Topic', topicSchema);