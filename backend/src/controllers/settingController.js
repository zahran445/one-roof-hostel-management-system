const prisma = require('../prisma/client');
const { sendSuccess, sendError } = require('../utils/apiResponse');

const getSettings = async (req, res, next) => {
  try {
    const [hostel, roomTypes, expenseCategories, complaintCategories] = await Promise.all([
      prisma.hostelSetting.findUnique({ where: { id: 1 } }),
      prisma.roomType.findMany({ orderBy: { name: 'asc' } }),
      prisma.expenseCategory.findMany({ orderBy: { name: 'asc' } }),
      prisma.complaintCategory.findMany({ orderBy: { name: 'asc' } }),
    ]);

    return sendSuccess(
      res,
      { hostel, roomTypes, expenseCategories, complaintCategories },
      'Settings fetched'
    );
  } catch (err) {
    next(err);
  }
};

const updateHostelSettings = async (req, res, next) => {
  try {
    const {
      hostelName,
      address,
      contactNumber,
      email,
      defaultMonthlyRent,
      paymentDueDay,
      lateFeeEnabled,
      lateFeeAmount,
      lateFeeGraceDays,
      currencySymbol,
    } = req.body;

    const logoFile = req.file;

    const updated = await prisma.hostelSetting.upsert({
      where: { id: 1 },
      update: {
        ...(hostelName !== undefined && { hostelName }),
        ...(address !== undefined && { address }),
        ...(contactNumber !== undefined && { contactNumber }),
        ...(email !== undefined && { email }),
        ...(defaultMonthlyRent !== undefined && { defaultMonthlyRent: parseFloat(defaultMonthlyRent) }),
        ...(paymentDueDay !== undefined && { paymentDueDay: parseInt(paymentDueDay, 10) }),
        ...(lateFeeEnabled !== undefined && {
          lateFeeEnabled: lateFeeEnabled === true || lateFeeEnabled === 'true',
        }),
        ...(lateFeeAmount !== undefined && { lateFeeAmount: parseFloat(lateFeeAmount) }),
        ...(lateFeeGraceDays !== undefined && { lateFeeGraceDays: parseInt(lateFeeGraceDays, 10) }),
        ...(currencySymbol !== undefined && { currencySymbol }),
        ...(logoFile && { logoPath: `/uploads/logo/${logoFile.filename}` }),
      },
      create: {
        id: 1,
        hostelName: hostelName || "ONE ROOF Men's Hostel",
        address: address || '',
        contactNumber: contactNumber || '',
        email: email || '',
      },
    });

    return sendSuccess(res, updated, 'Hostel settings updated');
  } catch (err) {
    next(err);
  }
};

const addRoomType = async (req, res, next) => {
  try {
    const { name, description, defaultRent } = req.body;
    const item = await prisma.roomType.create({
      data: {
        name,
        description: description || null,
        defaultRent: defaultRent ? parseFloat(defaultRent) : null,
      },
    });
    return sendSuccess(res, item, 'Room type added', 201);
  } catch (err) {
    next(err);
  }
};

const deleteRoomType = async (req, res, next) => {
  try {
    await prisma.roomType.delete({ where: { id: parseInt(req.params.id, 10) } });
    return sendSuccess(res, null, 'Room type deleted');
  } catch (err) {
    next(err);
  }
};

const addExpenseCategory = async (req, res, next) => {
  try {
    const { name, description } = req.body;
    const item = await prisma.expenseCategory.create({
      data: { name, description: description || null },
    });
    return sendSuccess(res, item, 'Expense category added', 201);
  } catch (err) {
    next(err);
  }
};

const deleteExpenseCategory = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const used = await prisma.expense.count({ where: { categoryId: id } });
    if (used > 0) {
      return sendError(res, 'Cannot delete category that is used by existing expenses.', 400);
    }
    await prisma.expenseCategory.delete({ where: { id } });
    return sendSuccess(res, null, 'Expense category deleted');
  } catch (err) {
    next(err);
  }
};

const addComplaintCategory = async (req, res, next) => {
  try {
    const { name } = req.body;
    const item = await prisma.complaintCategory.create({ data: { name } });
    return sendSuccess(res, item, 'Complaint category added', 201);
  } catch (err) {
    next(err);
  }
};

const deleteComplaintCategory = async (req, res, next) => {
  try {
    await prisma.complaintCategory.delete({ where: { id: parseInt(req.params.id, 10) } });
    return sendSuccess(res, null, 'Complaint category deleted');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getSettings,
  updateHostelSettings,
  addRoomType,
  deleteRoomType,
  addExpenseCategory,
  deleteExpenseCategory,
  addComplaintCategory,
  deleteComplaintCategory,
};
