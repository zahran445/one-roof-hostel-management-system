const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  generateInvoicesValidator,
  recordPaymentValidator,
  recordRefundValidator,
} = require('../validators/paymentValidator');

router.use(authenticate);

router.get('/', paymentController.listPayments);
router.post('/', recordPaymentValidator, validate, paymentController.recordPayment);
router.get('/invoices', paymentController.listInvoices);
router.post('/invoices/generate', generateInvoicesValidator, validate, paymentController.generateMonthlyInvoices);
router.get('/deposits', paymentController.listDeposits);
router.post('/refunds', recordRefundValidator, validate, paymentController.recordRefund);
router.get('/:id/receipt', paymentController.getReceipt);

module.exports = router;
