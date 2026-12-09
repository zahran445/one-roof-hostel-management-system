const express = require('express');
const router = express.Router();
const expenseController = require('../controllers/expenseController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createUploader } = require('../middleware/upload');
const { createExpenseValidator } = require('../validators/expenseValidator');

const expenseUpload = createUploader('expenses');

router.use(authenticate);

router.get('/', expenseController.listExpenses);
router.post('/', expenseUpload.single('bill'), createExpenseValidator, validate, expenseController.createExpense);
router.put('/:id', expenseUpload.single('bill'), expenseController.updateExpense);
router.delete('/:id', expenseController.deleteExpense);

module.exports = router;
