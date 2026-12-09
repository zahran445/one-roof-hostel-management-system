const express = require('express');
const router = express.Router();
const settingController = require('../controllers/settingController');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { createUploader } = require('../middleware/upload');

const logoUpload = createUploader('logo', true);

router.use(authenticate);

router.get('/', settingController.getSettings);
router.put('/hostel', authorize('OWNER', 'ADMIN'), logoUpload.single('logo'), settingController.updateHostelSettings);

router.post('/room-types', authorize('OWNER', 'ADMIN'), settingController.addRoomType);
router.delete('/room-types/:id', authorize('OWNER'), settingController.deleteRoomType);

router.post('/expense-categories', authorize('OWNER', 'ADMIN'), settingController.addExpenseCategory);
router.delete('/expense-categories/:id', authorize('OWNER'), settingController.deleteExpenseCategory);

router.post('/complaint-categories', authorize('OWNER', 'ADMIN'), settingController.addComplaintCategory);
router.delete('/complaint-categories/:id', authorize('OWNER'), settingController.deleteComplaintCategory);

module.exports = router;
