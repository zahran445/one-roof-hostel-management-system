const express = require('express');
const router = express.Router();
const { getReports } = require('../controllers/reportController');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);
router.get('/', getReports);

module.exports = router;
