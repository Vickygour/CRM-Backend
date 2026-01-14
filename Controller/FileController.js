const File = require('../Model/File');
const { cloudinary } = require('../config/cloudinary');
const Lead = require('../Model/LeadModel');
const Task = require('../Model/TaskModel');

// @desc    Upload file
// @route   POST /api/files/upload
// @access  Private
exports.uploadFile = async (req, res) => {
  try {
    // Debug logs
    console.log('=== File Upload Request ===');
    console.log('req.file:', req.file);
    console.log('req.body:', req.body);
    console.log('req.user:', req.user ? req.user._id : 'No user');
    console.log('==========================');

    // Check if file exists
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please upload a file',
      });
    }

    const { relatedTo, relatedId, description, tags } = req.body;

    // Validate required fields
    if (!relatedTo || !relatedId) {
      // Delete uploaded file from cloudinary
      try {
        await cloudinary.uploader.destroy(req.file.filename);
        console.log('File deleted from Cloudinary (validation failed)');
      } catch (deleteError) {
        console.error('Error deleting file:', deleteError);
      }

      return res.status(400).json({
        success: false,
        message: 'Please provide relatedTo and relatedId',
      });
    }

    // Check if related entity exists
    let entityExists;
    if (relatedTo === 'lead') {
      entityExists = await Lead.findById(relatedId);
      if (!entityExists) {
        // Delete uploaded file from cloudinary
        try {
          await cloudinary.uploader.destroy(req.file.filename);
        } catch (deleteError) {
          console.error('Error deleting file:', deleteError);
        }
        return res.status(404).json({
          success: false,
          message: 'Lead not found',
        });
      }
    } else if (relatedTo === 'task') {
      entityExists = await Task.findById(relatedId);
      if (!entityExists) {
        // Delete uploaded file from cloudinary
        try {
          await cloudinary.uploader.destroy(req.file.filename);
        } catch (deleteError) {
          console.error('Error deleting file:', deleteError);
        }
        return res.status(404).json({
          success: false,
          message: 'Task not found',
        });
      }
    }

    // Determine file type based on mimetype
    let fileType = 'other';
    if (req.file.mimetype.startsWith('image/')) {
      fileType = 'image';
    } else if (req.file.mimetype === 'application/pdf') {
      fileType = 'pdf';
    } else if (
      req.file.mimetype.includes('word') ||
      req.file.mimetype.includes('document')
    ) {
      fileType = 'document';
    } else if (
      req.file.mimetype.includes('sheet') ||
      req.file.mimetype.includes('excel')
    ) {
      fileType = 'spreadsheet';
    }

    // Create file record in database
    const file = await File.create({
      fileName: req.file.originalname,
      originalName: req.file.originalname,
      fileUrl: req.file.path, // Cloudinary URL
      publicId: req.file.filename, // Cloudinary public ID
      fileType,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      relatedTo,
      relatedId,
      uploadedBy: req.user._id,
      description: description || '',
      tags: tags ? tags.split(',').map((tag) => tag.trim()) : [],
    });

    console.log('File saved to database:', file._id);

    // Populate uploaded by user details
    const populatedFile = await File.findById(file._id).populate(
      'uploadedBy',
      'name email',
    );

    return res.status(201).json({
      success: true,
      message: 'File uploaded successfully',
      data: populatedFile,
    });
  } catch (error) {
    console.error('Upload File Error:', error);

    // If file was uploaded to cloudinary but database error occurred, clean up
    if (req.file && req.file.filename) {
      try {
        await cloudinary.uploader.destroy(req.file.filename);
        console.log('Cleanup: File deleted from Cloudinary after error');
      } catch (cleanupError) {
        console.error('Cleanup Error:', cleanupError);
      }
    }

    return res.status(500).json({
      success: false,
      message: error.message,
      error: process.env.NODE_ENV === 'development' ? error.stack : undefined,
    });
  }
};

// @desc    Get all files
// @route   GET /api/files
// @access  Private
exports.getAllFiles = async (req, res) => {
  try {
    const { relatedTo, relatedId, fileType, search } = req.query;

    let query = { isActive: true };

    // Apply filters
    if (relatedTo) query.relatedTo = relatedTo;
    if (relatedId) query.relatedId = relatedId;
    if (fileType) query.fileType = fileType;

    // Search functionality
    if (search) {
      query.$or = [
        { fileName: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { tags: { $regex: search, $options: 'i' } },
      ];
    }

    // Pagination
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const skip = (page - 1) * limit;

    // Fetch files
    const files = await File.find(query)
      .populate('uploadedBy', 'name email')
      .sort('-createdAt')
      .skip(skip)
      .limit(limit);

    const total = await File.countDocuments(query);

    return res.status(200).json({
      success: true,
      count: files.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      data: files,
    });
  } catch (error) {
    console.error('Get All Files Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get single file by ID
// @route   GET /api/files/:id
// @access  Private
exports.getFileById = async (req, res) => {
  try {
    const file = await File.findById(req.params.id).populate(
      'uploadedBy',
      'name email',
    );

    if (!file || !file.isActive) {
      return res.status(404).json({
        success: false,
        message: 'File not found',
      });
    }

    return res.status(200).json({
      success: true,
      data: file,
    });
  } catch (error) {
    console.error('Get File By ID Error:', error);

    // Handle invalid MongoDB ObjectId
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid file ID',
      });
    }

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get files by entity (lead/task)
// @route   GET /api/files/entity/:relatedTo/:relatedId
// @access  Private
exports.getFilesByEntity = async (req, res) => {
  try {
    const { relatedTo, relatedId } = req.params;

    // Validate relatedTo
    if (!['lead', 'task', 'general'].includes(relatedTo)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid relatedTo parameter. Must be: lead, task, or general',
      });
    }

    const files = await File.find({
      relatedTo,
      relatedId,
      isActive: true,
    })
      .populate('uploadedBy', 'name email')
      .sort('-createdAt');

    return res.status(200).json({
      success: true,
      count: files.length,
      data: files,
    });
  } catch (error) {
    console.error('Get Files By Entity Error:', error);

    // Handle invalid MongoDB ObjectId
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid entity ID',
      });
    }

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Delete file (soft delete)
// @route   DELETE /api/files/:id
// @access  Private
exports.deleteFile = async (req, res) => {
  try {
    const file = await File.findById(req.params.id);

    if (!file || !file.isActive) {
      return res.status(404).json({
        success: false,
        message: 'File not found',
      });
    }

    // Check authorization - only uploader, owner, or manager can delete
    if (
      file.uploadedBy.toString() !== req.user._id.toString() &&
      req.user.role !== 'owner' &&
      req.user.role !== 'manager'
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this file',
      });
    }

    // Delete from Cloudinary
    try {
      await cloudinary.uploader.destroy(file.publicId);
      console.log('File deleted from Cloudinary:', file.publicId);
    } catch (cloudinaryError) {
      console.error('Cloudinary deletion error:', cloudinaryError);
      // Continue with database deletion even if Cloudinary fails
    }

    // Soft delete - mark as inactive
    file.isActive = false;
    await file.save();

    return res.status(200).json({
      success: true,
      message: 'File deleted successfully',
    });
  } catch (error) {
    console.error('Delete File Error:', error);

    // Handle invalid MongoDB ObjectId
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid file ID',
      });
    }

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Update file metadata (description, tags)
// @route   PUT /api/files/:id
// @access  Private
exports.updateFile = async (req, res) => {
  try {
    const { description, tags } = req.body;

    let file = await File.findById(req.params.id);

    if (!file || !file.isActive) {
      return res.status(404).json({
        success: false,
        message: 'File not found',
      });
    }

    // Check authorization
    if (
      file.uploadedBy.toString() !== req.user._id.toString() &&
      req.user.role !== 'owner' &&
      req.user.role !== 'manager'
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this file',
      });
    }

    // Update fields
    if (description !== undefined) file.description = description;
    if (tags !== undefined) {
      file.tags =
        typeof tags === 'string'
          ? tags.split(',').map((tag) => tag.trim())
          : tags;
    }

    await file.save();

    const updatedFile = await File.findById(file._id).populate(
      'uploadedBy',
      'name email',
    );

    return res.status(200).json({
      success: true,
      message: 'File updated successfully',
      data: updatedFile,
    });
  } catch (error) {
    console.error('Update File Error:', error);

    // Handle invalid MongoDB ObjectId
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid file ID',
      });
    }

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get file statistics
// @route   GET /api/files/stats/overview
// @access  Private
exports.getFileStats = async (req, res) => {
  try {
    // Total files count
    const totalFiles = await File.countDocuments({ isActive: true });

    // Files by type
    const fileTypeStats = await File.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: '$fileType',
          count: { $sum: 1 },
          totalSize: { $sum: '$fileSize' },
        },
      },
      { $sort: { count: -1 } },
    ]);

    // Total storage used
    const totalSize = await File.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: null,
          totalBytes: { $sum: '$fileSize' },
        },
      },
    ]);

    // Files by entity type
    const entityStats = await File.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: '$relatedTo',
          count: { $sum: 1 },
        },
      },
    ]);

    // Recent uploads (last 10)
    const recentFiles = await File.find({ isActive: true })
      .populate('uploadedBy', 'name email')
      .sort('-createdAt')
      .limit(10);

    // Top uploaders
    const topUploaders = await File.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: '$uploadedBy',
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 5 },
    ]);

    // Populate user details for top uploaders
    await File.populate(topUploaders, {
      path: '_id',
      select: 'name email',
    });

    return res.status(200).json({
      success: true,
      data: {
        totalFiles,
        totalSizeMB: totalSize[0]
          ? (totalSize[0].totalBytes / (1024 * 1024)).toFixed(2)
          : 0,
        totalSizeGB: totalSize[0]
          ? (totalSize[0].totalBytes / (1024 * 1024 * 1024)).toFixed(2)
          : 0,
        fileTypeBreakdown: fileTypeStats.map((stat) => ({
          type: stat._id,
          count: stat.count,
          sizeMB: (stat.totalSize / (1024 * 1024)).toFixed(2),
        })),
        entityBreakdown: entityStats,
        recentUploads: recentFiles,
        topUploaders: topUploaders.map((uploader) => ({
          user: uploader._id,
          uploadCount: uploader.count,
        })),
      },
    });
  } catch (error) {
    console.error('Get File Stats Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Search files
// @route   GET /api/files/search
// @access  Private
exports.searchFiles = async (req, res) => {
  try {
    const { q } = req.query;

    if (!q || q.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Please provide a search query',
      });
    }

    const files = await File.find({
      isActive: true,
      $or: [
        { fileName: { $regex: q, $options: 'i' } },
        { originalName: { $regex: q, $options: 'i' } },
        { description: { $regex: q, $options: 'i' } },
        { tags: { $regex: q, $options: 'i' } },
      ],
    })
      .populate('uploadedBy', 'name email')
      .sort('-createdAt')
      .limit(50);

    return res.status(200).json({
      success: true,
      count: files.length,
      query: q,
      data: files,
    });
  } catch (error) {
    console.error('Search Files Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
