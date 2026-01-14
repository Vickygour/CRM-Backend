const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
  {
    projectName: {
      type: String,
      required: [true, 'Please provide project name'],
    },

    description: {
      type: String,
      required: [true, 'Please provide description'],
    },

    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      required: [true, 'Please assign to a client/lead'],
    },

    assignedTo: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
      },
    ],

    stage: {
      type: String,
      enum: [
        'planning',
        'in-progress',
        'review',
        'testing',
        'completed',
        'on-hold',
      ],
      default: 'planning',
    },

    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
    },

    status: {
      type: String,
      enum: ['pending', 'active', 'completed', 'cancelled'],
      default: 'pending',
    },

    startDate: {
      type: Date,
      default: Date.now,
    },

    deadline: {
      type: Date,
      required: [true, 'Please provide deadline'],
    },

    completedAt: Date,

    estimatedHours: {
      type: Number,
      default: 0,
    },

    actualHours: {
      type: Number,
      default: 0,
    },

    budget: {
      type: Number,
      default: 0,
    },

    tags: [
      {
        type: String,
      },
    ],

    attachments: [
      {
        fileName: String,
        fileUrl: String,
        uploadedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        uploadedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    comments: [
      {
        text: String,
        addedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        addedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    checklist: [
      {
        item: String,
        isCompleted: {
          type: Boolean,
          default: false,
        },
        completedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        completedAt: Date,
      },
    ],

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

// Indexes
taskSchema.index({ assignedTo: 1, status: 1 });
taskSchema.index({ client: 1 });
taskSchema.index({ deadline: 1 });

// Virtual for checking if overdue
taskSchema.virtual('isOverdue').get(function () {
  return this.status !== 'completed' && this.deadline < Date.now();
});

module.exports = mongoose.model('Task', taskSchema);
