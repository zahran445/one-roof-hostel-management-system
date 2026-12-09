const express = require('express');
const router = express.Router();
const enquiryController = require('../controllers/enquiryController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createEnquiryValidator, updateEnquiryValidator } = require('../validators/enquiryValidator');

router.use(authenticate);

router.get('/', enquiryController.listEnquiries);
router.post('/', createEnquiryValidator, validate, enquiryController.createEnquiry);
router.put('/:id', updateEnquiryValidator, validate, enquiryController.updateEnquiry);
router.delete('/:id', enquiryController.deleteEnquiry);

module.exports = router;
