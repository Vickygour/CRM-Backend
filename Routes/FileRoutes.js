const express = require('express');
const router = express.Router();
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const { protect } = require('../middleware/auth');
const {
  uploadFile,
  getAllFiles,
  getFileById,
  deleteFile,
  getFilesByEntity,
  getFileStats,
} = require('../Controller/FileController');

// Direct cloudinary config (agar config file se issue aa raha ho)
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Create storage
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'crm-files',
    allowed_formats: [
      'jpg',
      'jpeg',
      'png',
      'pdf',
      'doc',
      'docx',
      'xls',
      'xlsx',
    ],
    resource_type: 'auto',
  },
});

// Create upload middleware
const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 },
});

// Protect all routes
router.use(protect);

// Routes
router.get('/stats/overview', getFileStats);
router.get('/entity/:relatedTo/:relatedId', getFilesByEntity);
router.post('/upload', upload.single('file'), uploadFile);
router.get('/', getAllFiles);
router.get('/:id', getFileById);
router.delete('/:id', deleteFile);

module.exports = router;
