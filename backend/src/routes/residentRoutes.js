const express = require('express');
const router = express.Router();
const residentController = require('../controllers/residentController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { BASE_UPLOAD_DIR } = require('../middleware/upload');

const residentStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const sub = file.fieldname === 'profilePhoto' ? 'profiles' : 'documents';
    const dir = path.join(BASE_UPLOAD_DIR, sub);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
  },
});

const residentUpload = multer({
  storage: residentStorage,
  fileFilter: (req, file, cb) => {
    const allowed =
      file.fieldname === 'profilePhoto'
        ? ['image/jpeg', 'image/png', 'image/webp']
        : ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error(`Invalid file type (${file.mimetype})`), false);
  },
  limits: { fileSize: (parseInt(process.env.MAX_FILE_SIZE_MB || '5', 10)) * 1024 * 1024 },
});

const { createResidentValidator, checkoutValidator } = require('../validators/residentValidator');

router.use(authenticate);

router.get('/', residentController.listResidents);
router.get('/:id', residentController.getResidentById);
router.get('/:id/documents/:docId', residentController.downloadResidentDocument);

router.post(
  '/',
  residentUpload.fields([
    { name: 'profilePhoto', maxCount: 1 },
    { name: 'idDocument', maxCount: 1 },
    { name: 'idFrontPhoto', maxCount: 1 },
    { name: 'idBackPhoto', maxCount: 1 },
  ]),
  createResidentValidator,
  validate,
  residentController.createResident
);

router.put(
  '/:id',
  residentUpload.fields([
    { name: 'profilePhoto', maxCount: 1 },
    { name: 'idDocument', maxCount: 1 },
    { name: 'idFrontPhoto', maxCount: 1 },
    { name: 'idBackPhoto', maxCount: 1 },
  ]),
  residentController.updateResident
);

router.post('/bulk-change-rent', residentController.bulkChangeRent);
router.post('/:id/change-rent', residentController.changeResidentRent);
router.post('/:id/checkout', checkoutValidator, validate, residentController.checkoutResident);
router.delete('/:id', residentController.archiveResident);

module.exports = router;
