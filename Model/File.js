const mongoose = require('mongoose');

const fileSchema = new mongoose.Schema(
  {
    fileName: {
      type: String,
      required: [true, 'Please provide file name'],
    },

    originalName: {
      type: String,
      required: true,
    },

    fileUrl: {
      type: String,
      required: [true, 'File URL is required'],
    },

    publicId: {
      type: String,
      required: true,
    },

    fileType: {
      type: String,
      enum: ['image', 'document', 'spreadsheet', 'pdf', 'other'],
      required: true,
    },

    fileSize: {
      type: Number,
      required: true,
    },

    mimeType: {
      type: String,
      required: true,
    },

    relatedTo: {
      type: String,
      enum: ['lead', 'task', 'general'],
      required: true,
    },

    relatedId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },

    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    description: String,

    tags: [String],

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  },
);

// Indexes for faster queries
fileSchema.index({ relatedTo: 1, relatedId: 1 });
fileSchema.index({ uploadedBy: 1 });
fileSchema.index({ createdAt: -1 });

module.exports = mongoose.model('File', fileSchema);
