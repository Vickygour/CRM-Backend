const mongoose = require('mongoose');

const leadSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide lead name'],
    },
    email: {
      type: String,
      required: [true, 'Please provide email'],
      lowercase: true,
    },
    phone: {
      type: String,
      required: [true, 'Please provide phone number'],
    },
    company: String,

    source: {
      type: String,
      enum: [
        'website',
        'referral',
        'ads',
        'cold-call',
        'social-media',
        'other',
      ],
      default: 'website',
    },

    status: {
      type: String,
      enum: [
        'new',
        'contacted',
        'qualified',
        'proposal',
        'negotiation',
        'converted',
        'lost',
      ],
      default: 'new',
    },

    pipeline: {
      type: String,
      default: 'stage1',
    },

    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Lead must be assigned to someone'],
    },

    followUpNotes: [
      {
        note: { type: String, required: true },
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

    nextFollowUp: Date,

    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
    },

    dealValue: {
      type: Number,
      default: 0,
    },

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

// Index for faster queries
leadSchema.index({ email: 1, phone: 1 });
leadSchema.index({ assignedTo: 1, status: 1 });

module.exports = mongoose.model('Lead', leadSchema);
