const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');

// Direct configuration
cloudinary.config({
  cloud_name: 'dzuk8bmvk',
  api_key: '991487672948186',
  api_secret: '4yaxs96B6uwNb2L3qXw8Nz1ge_U',
});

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

module.exports = { cloudinary, storage };
