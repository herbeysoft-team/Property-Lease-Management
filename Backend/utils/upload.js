const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure upload directories exist
const ensureDir = (dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
};

const UPLOAD_BASE = path.join(__dirname, '../../uploads');

// Storage engine — organizes files into subdirectories by type
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    let subDir = 'documents';

    if (file.mimetype.startsWith('image/')) {
      subDir = 'images';
    } else if (file.mimetype === 'application/pdf') {
      subDir = 'pdf';
    }

    const dest = path.join(UPLOAD_BASE, subDir);
    ensureDir(dest);
    cb(null, dest);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname).toLowerCase();
    const baseName = path.basename(file.originalname, ext)
      .replace(/\s+/g, '-')
      .replace(/[^a-zA-Z0-9-_]/g, '')
      .slice(0, 50);
    cb(null, `${baseName}-${uniqueSuffix}${ext}`);
  },
});

// File type filter
const fileFilter = (req, file, cb) => {
  const allowedMimes = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ];

  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`File type not allowed: ${file.mimetype}`), false);
  }
};

const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024; // 10MB default

// General document upload (single file)
const uploadDocument = multer({
  storage,
  fileFilter,
  limits: { fileSize: MAX_FILE_SIZE },
}).single('file');

// Property image upload (single image)
const uploadImage = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'), false);
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB for images
}).single('image');

// Multiple documents upload (up to 5 files)
const uploadMultiple = multer({
  storage,
  fileFilter,
  limits: { fileSize: MAX_FILE_SIZE },
}).array('files', 5);

/**
 * Wraps multer middleware in a promise so controllers can await it
 * and catch errors cleanly.
 */
const handleUpload = (uploadMiddleware) => (req, res) =>
  new Promise((resolve, reject) => {
    uploadMiddleware(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        reject({ status: 400, message: `Upload error: ${err.message}` });
      } else if (err) {
        reject({ status: 400, message: err.message });
      } else {
        resolve();
      }
    });
  });

/**
 * Builds a public URL for a stored file.
 * e.g. /uploads/images/photo-1234.jpg
 */
const getFileUrl = (file) => {
  if (!file) return null;
  // file.path is absolute; strip the project root to get a relative URL
  const relativePath = file.path.replace(path.join(__dirname, '../../'), '');
  return `/${relativePath.replace(/\\/g, '/')}`;
};

/**
 * Deletes a file from disk given its stored URL path.
 */
const deleteFile = (fileUrl) => {
  if (!fileUrl) return;
  const filePath = path.join(__dirname, '../../', fileUrl.replace(/^\//, ''));
  fs.unlink(filePath, (err) => {
    if (err && err.code !== 'ENOENT') {
      console.error('Failed to delete file:', filePath, err.message);
    }
  });
};

module.exports = {
  uploadDocument,
  uploadImage,
  uploadMultiple,
  handleUpload,
  getFileUrl,
  deleteFile,
};