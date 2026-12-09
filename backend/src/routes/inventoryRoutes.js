const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const inventoryController = require('../controllers/inventoryController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

router.use(authenticate);

router.get('/', inventoryController.listInventory);
router.post(
  '/',
  [
    body('itemName').trim().notEmpty().withMessage('Item name is required'),
    body('category').trim().notEmpty().withMessage('Category is required'),
    body('quantity').isInt({ min: 0 }).withMessage('Quantity must be >= 0'),
  ],
  validate,
  inventoryController.createInventoryItem
);
router.put('/:id', inventoryController.updateInventoryItem);
router.post(
  '/:id/transaction',
  [
    body('type').isIn(['PURCHASE', 'ADJUSTMENT', 'DAMAGED', 'DISPOSED', 'TRANSFER']),
    body('quantityDelta').isInt().withMessage('Quantity change must be an integer'),
  ],
  validate,
  inventoryController.recordInventoryTransaction
);

module.exports = router;
