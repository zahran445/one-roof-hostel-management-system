const express = require('express');
const router = express.Router();
const complaintController = require('../controllers/complaintController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createUploader } = require('../middleware/upload');
const { createComplaintValidator, updateComplaintValidator } = require('../validators/complaintValidator');

const complaintUpload = createUploader('complaints', true);

router.use(authenticate);

router.get('/', complaintController.listComplaints);
router.post('/', complaintUpload.single('photo'), createComplaintValidator, validate, complaintController.createComplaint);
router.put('/:id', updateComplaintValidator, validate, complaintController.updateComplaint);

module.exports = router;
