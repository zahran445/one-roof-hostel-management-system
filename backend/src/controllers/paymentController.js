const dayjs = require('dayjs');
const prisma = require('../prisma/client');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { getPagination, getPaginationMeta } = require('../utils/pagination');
const {
  generateInvoiceNumber,
  generatePaymentCode,
  generateRefundCode,
} = require('../utils/idGenerator');
const { logActivity } = require('../utils/auditLog');

const generateMonthlyInvoices = async (req, res, next) => {
  try {
    const month = parseInt(req.body.month, 10);
    const year = parseInt(req.body.year, 10);

    const settings = await prisma.hostelSetting.findUnique({ where: { id: 1 } });
    const dueDay = settings?.paymentDueDay || 5;
    const dueDate = new Date(year, month - 1, dueDay);

    const activeResidents = await prisma.resident.findMany({
      where: { status: 'ACTIVE', isDeleted: false },
    });

    let createdCount = 0;
    let skippedCount = 0;

    await prisma.$transaction(async (tx) => {
      let seq = await tx.rentInvoice.count({ where: { billingYear: year, billingMonth: month } });

      for (const resident of activeResidents) {
        const existing = await tx.rentInvoice.findUnique({
          where: {
            residentId_billingMonth_billingYear: {
              residentId: resident.id,
              billingMonth: month,
              billingYear: year,
            },
          },
        });

        if (existing) {
          skippedCount++;
          continue;
        }

        seq++;
        await tx.rentInvoice.create({
          data: {
            invoiceNumber: generateInvoiceNumber(year, month, seq),
            residentId: resident.id,
            billingMonth: month,
            billingYear: year,
            baseAmount: resident.monthlyRent,
            totalAmount: resident.monthlyRent,
            paidAmount: 0,
            dueDate,
            status: 'PENDING',
          },
        });
        createdCount++;
      }

      await logActivity(
        {
          userId: req.user.id,
          action: 'INVOICES_GENERATED',
          entityType: 'RentInvoice',
          description: `Generated ${createdCount} rent invoices for ${month}/${year} (${skippedCount} skipped as already existing)`,
          ipAddress: req.ip,
        },
        tx
      );
    });

    return sendSuccess(
      res,
      { createdCount, skippedCount, month, year },
      `Generated ${createdCount} invoices (${skippedCount} already existed)`,
      201
    );
  } catch (err) {
    next(err);
  }
};

const listInvoices = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const { status, month, year, residentId, search } = req.query;

    // Mark past-due pending/partial invoices as OVERDUE
    const todayStart = dayjs().startOf('day').toDate();
    await prisma.rentInvoice.updateMany({
      where: {
        status: { in: ['PENDING', 'PARTIAL'] },
        dueDate: { lt: todayStart },
      },
      data: { status: 'OVERDUE' },
    });

    const where = {};
    if (status) where.status = status;
    if (month) where.billingMonth = parseInt(month, 10);
    if (year) where.billingYear = parseInt(year, 10);
    if (residentId) where.residentId = parseInt(residentId, 10);
    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search, mode: 'insensitive' } },
        { resident: { fullName: { contains: search, mode: 'insensitive' } } },
        { resident: { residentCode: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [total, invoices] = await Promise.all([
      prisma.rentInvoice.count({ where }),
      prisma.rentInvoice.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ billingYear: 'desc' }, { billingMonth: 'desc' }, { dueDate: 'asc' }],
        include: {
          resident: {
            select: {
              id: true,
              residentCode: true,
              fullName: true,
              phone: true,
              currentBed: {
                select: {
                  bedNumber: true,
                  room: { select: { roomNumber: true } },
                },
              },
            },
          },
        },
      }),
    ]);

    const formatted = invoices.map((inv) => ({
      ...inv,
      outstanding: Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)),
    }));

    return sendSuccess(res, formatted, 'Invoices fetched', 200, getPaginationMeta(total, page, limit));
  } catch (err) {
    next(err);
  }
};

const listPayments = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const { residentId, category, paymentMethod, startDate, endDate, search } = req.query;

    const where = {};
    if (residentId) where.residentId = parseInt(residentId, 10);
    if (category) where.category = category;
    if (paymentMethod) where.paymentMethod = paymentMethod;
    if (startDate || endDate) {
      where.paymentDate = {};
      if (startDate) where.paymentDate.gte = dayjs(startDate).startOf('day').toDate();
      if (endDate) where.paymentDate.lte = dayjs(endDate).endOf('day').toDate();
    }
    if (search) {
      where.OR = [
        { paymentCode: { contains: search, mode: 'insensitive' } },
        { transactionReference: { contains: search, mode: 'insensitive' } },
        { resident: { fullName: { contains: search, mode: 'insensitive' } } },
        { resident: { residentCode: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [total, payments, sumAgg] = await Promise.all([
      prisma.payment.count({ where }),
      prisma.payment.findMany({
        where,
        skip,
        take: limit,
        orderBy: { paymentDate: 'desc' },
        include: {
          resident: { select: { id: true, residentCode: true, fullName: true, phone: true } },
          invoice: { select: { id: true, invoiceNumber: true, billingMonth: true, billingYear: true } },
          recordedBy: { select: { id: true, fullName: true } },
        },
      }),
      prisma.payment.aggregate({
        _sum: { amount: true },
        where: { ...where, category: { not: 'REFUND' } },
      }),
    ]);

    return sendSuccess(
      res,
      payments,
      'Payments fetched',
      200,
      {
        ...getPaginationMeta(total, page, limit),
        totalCollected: Number(sumAgg._sum.amount || 0),
      }
    );
  } catch (err) {
    next(err);
  }
};

const recordPayment = async (req, res, next) => {
  try {
    const {
      residentId,
      invoiceId,
      amount,
      paymentDate,
      paymentMethod,
      category,
      transactionReference,
      notes,
    } = req.body;

    const payAmount = parseFloat(amount);
    const parsedResidentId = parseInt(residentId, 10);

    const payment = await prisma.$transaction(async (tx) => {
      const resident = await tx.resident.findFirst({
        where: { id: parsedResidentId, isDeleted: false },
      });
      if (!resident) {
        const err = new Error('Resident not found.');
        err.statusCode = 404;
        throw err;
      }

      let linkedInvoiceId = invoiceId ? parseInt(invoiceId, 10) : null;

      if (linkedInvoiceId) {
        const invoice = await tx.rentInvoice.findUnique({ where: { id: linkedInvoiceId } });
        if (!invoice || invoice.residentId !== parsedResidentId) {
          const err = new Error('Invoice not found for this resident.');
          err.statusCode = 404;
          throw err;
        }
        const remaining = Number(invoice.totalAmount) - Number(invoice.paidAmount);
        if (payAmount > remaining + 0.01) {
          const err = new Error(`Payment amount exceeds remaining invoice balance (₹${remaining.toFixed(2)}).`);
          err.statusCode = 400;
          throw err;
        }

        const newPaid = Number(invoice.paidAmount) + payAmount;
        const nextStatus = newPaid >= Number(invoice.totalAmount) ? 'PAID' : 'PARTIAL';

        await tx.rentInvoice.update({
          where: { id: linkedInvoiceId },
          data: { paidAmount: newPaid, status: nextStatus },
        });
      }

      if (category === 'SECURITY_DEPOSIT') {
        await tx.deposit.create({
          data: {
            residentId: parsedResidentId,
            amount: payAmount,
            status: 'HELD',
            receivedDate: paymentDate ? new Date(paymentDate) : new Date(),
            notes: notes || 'Security deposit received',
          },
        });
      }

      const count = await tx.payment.count();
      const created = await tx.payment.create({
        data: {
          paymentCode: generatePaymentCode(count + 1),
          residentId: parsedResidentId,
          invoiceId: linkedInvoiceId,
          amount: payAmount,
          paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
          paymentMethod,
          category,
          transactionReference: transactionReference || null,
          notes: notes || null,
          recordedById: req.user.id,
        },
        include: {
          resident: { select: { id: true, residentCode: true, fullName: true } },
          invoice: { select: { id: true, invoiceNumber: true } },
        },
      });

      await logActivity(
        {
          userId: req.user.id,
          action: 'PAYMENT_RECORDED',
          entityType: 'Payment',
          entityId: created.id,
          description: `Recorded ${category} payment of ₹${payAmount} for ${resident.fullName}`,
          ipAddress: req.ip,
        },
        tx
      );

      return created;
    });

    return sendSuccess(res, payment, 'Payment recorded successfully', 201);
  } catch (err) {
    next(err);
  }
};

const getReceipt = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [payment, settings] = await Promise.all([
      prisma.payment.findUnique({
        where: { id },
        include: {
          resident: {
            select: {
              residentCode: true,
              fullName: true,
              phone: true,
              email: true,
              currentBed: {
                select: {
                  bedNumber: true,
                  room: { select: { roomNumber: true } },
                },
              },
            },
          },
          invoice: true,
          recordedBy: { select: { fullName: true } },
        },
      }),
      prisma.hostelSetting.findUnique({ where: { id: 1 } }),
    ]);

    if (!payment) return sendError(res, 'Payment receipt not found.', 404);
    return sendSuccess(res, { payment, hostel: settings }, 'Receipt fetched');
  } catch (err) {
    next(err);
  }
};

const listDeposits = async (req, res, next) => {
  try {
    const deposits = await prisma.deposit.findMany({
      orderBy: { receivedDate: 'desc' },
      include: {
        resident: { select: { id: true, residentCode: true, fullName: true, phone: true, status: true } },
      },
    });
    return sendSuccess(res, deposits, 'Deposits fetched');
  } catch (err) {
    next(err);
  }
};

const recordRefund = async (req, res, next) => {
  try {
    const { residentId, depositId, amount, paymentMethod, transactionReference, reason } = req.body;
    const refundAmt = parseFloat(amount);

    const refund = await prisma.$transaction(async (tx) => {
      const refCount = await tx.refund.count();
      const createdRefund = await tx.refund.create({
        data: {
          refundCode: generateRefundCode(refCount + 1),
          residentId: parseInt(residentId, 10),
          depositId: depositId ? parseInt(depositId, 10) : null,
          amount: refundAmt,
          paymentMethod,
          transactionReference: transactionReference || null,
          reason: reason || null,
        },
      });

      if (depositId) {
        const dep = await tx.deposit.findUnique({ where: { id: parseInt(depositId, 10) } });
        if (dep) {
          const totalRefunded = Number(dep.refundedAmount) + refundAmt;
          const nextStatus =
            totalRefunded + Number(dep.deductedAmount) >= Number(dep.amount)
              ? 'REFUNDED'
              : 'PARTIALLY_REFUNDED';
          await tx.deposit.update({
            where: { id: dep.id },
            data: {
              refundedAmount: totalRefunded,
              status: nextStatus,
              settledDate: new Date(),
            },
          });
        }
      }

      const payCount = await tx.payment.count();
      await tx.payment.create({
        data: {
          paymentCode: generatePaymentCode(payCount + 1),
          residentId: parseInt(residentId, 10),
          amount: refundAmt,
          paymentMethod,
          category: 'REFUND',
          transactionReference: transactionReference || null,
          notes: reason || 'Refund issued',
          recordedById: req.user.id,
        },
      });

      return createdRefund;
    });

    return sendSuccess(res, refund, 'Refund recorded successfully', 201);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  generateMonthlyInvoices,
  listInvoices,
  listPayments,
  recordPayment,
  getReceipt,
  listDeposits,
  recordRefund,
};
