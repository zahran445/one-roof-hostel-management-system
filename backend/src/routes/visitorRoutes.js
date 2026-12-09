const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const visitorController = require('../controllers/visitorController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

router.use(authenticate);

router.get('/', visitorController.listVisitors);
router.post(
  '/',
  [
    body('visitorName').trim().notEmpty().withMessage('Visitor name is required'),
    body('phone').trim().notEmpty().withMessage('Phone is required'),
    body('residentId').isInt({ min: 1 }).withMessage('Resident is required'),
    body('purpose').trim().notEmpty().withMessage('Purpose is required'),
  ],
  validate,
  visitorController.registerVisitor
);
router.patch('/:id/exit', visitorController.markExit);

module.exports = router;
