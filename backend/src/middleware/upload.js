const multer = require('multer');
const path = require('path');
const fs = require('fs');

const BASE_UPLOAD_DIR = path.resolve(__dirname, '../../', process.env.UPLOAD_DIR || 'uploads');

const ensureDir = (dirPath) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
};

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
];

const createUploader = (subFolder, imagesOnly = false) => {
  const targetDir = path.join(BASE_UPLOAD_DIR, subFolder);
  ensureDir(targetDir);

  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      ensureDir(targetDir);
      cb(null, targetDir);
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${subFolder}-${uniqueSuffix}${ext}`);
    },
  });

  const fileFilter = (req, file, cb) => {
    const allowed = imagesOnly
      ? ['image/jpeg', 'image/png', 'image/webp']
      : ALLOWED_MIME_TYPES;

    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(
        new Error(
          `Invalid file type (${file.mimetype}). Allowed: ${allowed.join(', ')}`
        ),
        false
      );
    }
  };

  const maxMb = parseInt(process.env.MAX_FILE_SIZE_MB || '5', 10);

  return multer({
    storage,
    fileFilter,
    limits: { fileSize: maxMb * 1024 * 1024 },
  });
};

module.exports = { createUploader, BASE_UPLOAD_DIR };
