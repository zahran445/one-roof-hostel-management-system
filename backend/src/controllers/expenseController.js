const dayjs = require('dayjs');
const prisma = require('../prisma/client');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { getPagination, getPaginationMeta } = require('../utils/pagination');
const { generateExpenseCode } = require('../utils/idGenerator');
const { logActivity } = require('../utils/auditLog');

const listExpenses = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const { categoryId, startDate, endDate, search } = req.query;

    const where = {};
    if (categoryId) where.categoryId = parseInt(categoryId, 10);
    if (startDate || endDate) {
      where.expenseDate = {};
      if (startDate) where.expenseDate.gte = dayjs(startDate).startOf('day').toDate();
      if (endDate) where.expenseDate.lte = dayjs(endDate).endOf('day').toDate();
    }
    if (search) {
      where.OR = [
        { description: { contains: search, mode: 'insensitive' } },
        { vendorName: { contains: search, mode: 'insensitive' } },
        { expenseCode: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [total, expenses, totalAgg, categories] = await Promise.all([
      prisma.expense.count({ where }),
      prisma.expense.findMany({
        where,
        skip,
        take: limit,
        orderBy: { expenseDate: 'desc' },
        include: {
          category: { select: { id: true, name: true } },
          recordedBy: { select: { id: true, fullName: true } },
        },
      }),
      prisma.expense.aggregate({ _sum: { amount: true }, where }),
      prisma.expenseCategory.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }),
    ]);

    // Category-wise breakdown for chart
    const grouped = await prisma.expense.groupBy({
      by: ['categoryId'],
      _sum: { amount: true },
      where,
    });
    const catMap = Object.fromEntries(categories.map((c) => [c.id, c.name]));
    const categorySummary = grouped.map((g) => ({
      categoryId: g.categoryId,
      category: catMap[g.categoryId] || 'Other',
      amount: Number(g._sum.amount || 0),
    }));

    return sendSuccess(
      res,
      expenses,
      'Expenses fetched',
      200,
      {
        ...getPaginationMeta(total, page, limit),
        totalAmount: Number(totalAgg._sum.amount || 0),
        categorySummary,
      }
    );
  } catch (err) {
    next(err);
  }
};

const createExpense = async (req, res, next) => {
  try {
    const { categoryId, description, amount, expenseDate, paymentMethod, vendorName, notes } = req.body;
    const billFile = req.file;

    const count = await prisma.expense.count();
    const expense = await prisma.expense.create({
      data: {
        expenseCode: generateExpenseCode(count + 1),
        categoryId: parseInt(categoryId, 10),
        description,
        amount: parseFloat(amount),
        expenseDate: new Date(expenseDate),
        paymentMethod,
        vendorName: vendorName || null,
        billFilePath: billFile ? `/uploads/expenses/${billFile.filename}` : null,
        billFileName: billFile ? billFile.originalname : null,
        notes: notes || null,
        recordedById: req.user.id,
      },
      include: { category: { select: { id: true, name: true } } },
    });

    await logActivity({
      userId: req.user.id,
      action: 'EXPENSE_CREATED',
      entityType: 'Expense',
      entityId: expense.id,
      description: `Recorded expense ${expense.expenseCode}: ${description} (₹${amount})`,
      ipAddress: req.ip,
    });

    return sendSuccess(res, expense, 'Expense recorded successfully', 201);
  } catch (err) {
    next(err);
  }
};

const updateExpense = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await prisma.expense.findUnique({ where: { id } });
    if (!existing) return sendError(res, 'Expense not found.', 404);

    const { categoryId, description, amount, expenseDate, paymentMethod, vendorName, notes } = req.body;
    const billFile = req.file;

    const updated = await prisma.expense.update({
      where: { id },
      data: {
        ...(categoryId !== undefined && { categoryId: parseInt(categoryId, 10) }),
        ...(description !== undefined && { description }),
        ...(amount !== undefined && { amount: parseFloat(amount) }),
        ...(expenseDate !== undefined && { expenseDate: new Date(expenseDate) }),
        ...(paymentMethod !== undefined && { paymentMethod }),
        ...(vendorName !== undefined && { vendorName: vendorName || null }),
        ...(notes !== undefined && { notes: notes || null }),
        ...(billFile && {
          billFilePath: `/uploads/expenses/${billFile.filename}`,
          billFileName: billFile.originalname,
        }),
      },
      include: { category: { select: { id: true, name: true } } },
    });

    return sendSuccess(res, updated, 'Expense updated successfully');
  } catch (err) {
    next(err);
  }
};

const deleteExpense = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    await prisma.expense.delete({ where: { id } });
    return sendSuccess(res, null, 'Expense deleted');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listExpenses,
  createExpense,
  updateExpense,
  deleteExpense,
};
