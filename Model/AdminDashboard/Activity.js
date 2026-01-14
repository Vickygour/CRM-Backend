const mongoose = require('mongoose');

const activitySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    type: {
      type: String,
      enum: ['lead', 'task', 'file', 'user', 'comment'],
      required: true,
    },

    action: {
      type: String,
      enum: ['created', 'updated', 'deleted', 'completed', 'assigned'],
      required: true,
    },

    description: {
      type: String,
      required: true,
    },

    relatedTo: {
      type: mongoose.Schema.Types.ObjectId,
    },

    metadata: {
      type: Object,
    },
  },
  {
    timestamps: true,
  },
);

// Index for faster queries
activitySchema.index({ user: 1, createdAt: -1 });
activitySchema.index({ type: 1, createdAt: -1 });

module.exports = mongoose.model('Activity', activitySchema);
