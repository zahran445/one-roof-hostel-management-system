const dayjs = require('dayjs');
const prisma = require('../prisma/client');
const { sendSuccess } = require('../utils/apiResponse');

const getReports = async (req, res, next) => {
  try {
    const startDate = req.query.startDate
      ? dayjs(req.query.startDate).startOf('day').toDate()
      : dayjs().startOf('month').toDate();
    const endDate = req.query.endDate
      ? dayjs(req.query.endDate).endOf('day').toDate()
      : dayjs().endOf('month').toDate();

    const [
      activeResidentsCount,
      rooms,
      rentPayments,
      depositPayments,
      refunds,
      expenses,
      pendingInvoices,
      admissions,
      checkouts,
      enquiries,
      complaints,
      heldDepositsAgg,
      expenseCategories,
      activeRentRollAgg,
      rentRevisions,
    ] = await Promise.all([
      prisma.resident.count({ where: { status: 'ACTIVE', isDeleted: false } }),
      prisma.room.findMany({
        where: { isDeleted: false },
        include: {
          beds: {
            include: {
              currentResident: { select: { id: true, residentCode: true, fullName: true } },
            },
          },
        },
        orderBy: { roomNumber: 'asc' },
      }),
      prisma.payment.findMany({
        where: {
          category: { in: ['MONTHLY_RENT', 'ADVANCE_RENT', 'OTHER_CHARGES'] },
          paymentDate: { gte: startDate, lte: endDate },
        },
        include: { resident: { select: { id: true, residentCode: true, fullName: true } } },
        orderBy: { paymentDate: 'desc' },
      }),
      prisma.payment.findMany({
        where: {
          category: 'SECURITY_DEPOSIT',
          paymentDate: { gte: startDate, lte: endDate },
        },
      }),
      prisma.refund.findMany({
        where: { refundDate: { gte: startDate, lte: endDate } },
        include: { resident: { select: { residentCode: true, fullName: true } } },
      }),
      prisma.expense.findMany({
        where: { expenseDate: { gte: startDate, lte: endDate } },
        include: { category: { select: { id: true, name: true } } },
        orderBy: { expenseDate: 'desc' },
      }),
      prisma.rentInvoice.findMany({
        where: { status: { in: ['PENDING', 'PARTIAL', 'OVERDUE'] } },
        include: { resident: { select: { id: true, residentCode: true, fullName: true, phone: true } } },
        orderBy: { dueDate: 'asc' },
      }),
      prisma.resident.findMany({
        where: { isDeleted: false, joiningDate: { gte: startDate, lte: endDate } },
        select: { id: true, residentCode: true, fullName: true, phone: true, joiningDate: true, monthlyRent: true },
        orderBy: { joiningDate: 'desc' },
      }),
      prisma.resident.findMany({
        where: { isDeleted: false, checkoutDate: { gte: startDate, lte: endDate } },
        select: { id: true, residentCode: true, fullName: true, phone: true, checkoutDate: true },
        orderBy: { checkoutDate: 'desc' },
      }),
      prisma.enquiry.findMany({
        where: { enquiryDate: { gte: startDate, lte: endDate } },
      }),
      prisma.complaint.findMany({
        where: { complaintDate: { gte: startDate, lte: endDate } },
        include: {
          resident: { select: { fullName: true } },
          room: { select: { roomNumber: true } },
        },
      }),
      prisma.deposit.aggregate({
        _sum: { amount: true },
        where: { status: 'HELD' },
      }),
      prisma.expenseCategory.findMany(),
      prisma.resident.aggregate({
        _sum: { monthlyRent: true },
        where: { status: 'ACTIVE', isDeleted: false },
      }),
      prisma.rentRevision
        ? prisma.rentRevision.findMany({
            where: { effectiveDate: { gte: startDate, lte: endDate } },
            orderBy: { effectiveDate: 'desc' },
            include: {
              resident: { select: { id: true, residentCode: true, fullName: true } },
              changedBy: { select: { fullName: true } },
            },
          })
        : Promise.resolve([]),
    ]);

    const rentIncomeTotal = rentPayments.reduce((s, p) => s + Number(p.amount), 0);
    const depositsCollectedInRange = depositPayments.reduce((s, p) => s + Number(p.amount), 0);
    const refundsIssuedInRange = refunds.reduce((s, r) => s + Number(r.amount), 0);
    const expensesTotal = expenses.reduce((s, e) => s + Number(e.amount), 0);
    const pendingRentTotal = pendingInvoices.reduce(
      (s, inv) => s + Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)),
      0
    );

    const totalBeds = rooms.reduce((s, r) => s + r.beds.length, 0);
    const occupiedBeds = rooms.reduce(
      (s, r) => s + r.beds.filter((b) => b.status === 'OCCUPIED').length,
      0
    );
    const availableBedsList = [];
    rooms.forEach((r) => {
      r.beds
        .filter((b) => b.status === 'AVAILABLE')
        .forEach((b) => {
          availableBedsList.push({
            bedId: b.id,
            bedNumber: b.bedNumber,
            roomNumber: r.roomNumber,
            floor: r.floor,
            roomType: r.roomType,
            monthlyRent: Number(r.monthlyRent),
          });
        });
    });

    // Category-wise expenses
    const expByCatMap = {};
    expenses.forEach((e) => {
      const name = e.category?.name || 'Other';
      expByCatMap[name] = (expByCatMap[name] || 0) + Number(e.amount);
    });
    const categoryWiseExpenses = Object.entries(expByCatMap).map(([category, amount]) => ({
      category,
      amount,
    }));

    // Enquiry conversion
    const totalEnquiries = enquiries.length;
    const convertedEnquiries = enquiries.filter((e) => e.status === 'CONVERTED').length;

    // 12-month Rent Income vs Operating Expenses
    const monthlyTrend = [];
    const baseMonth = dayjs(endDate);
    for (let i = 5; i >= 0; i--) {
      const m = baseMonth.subtract(i, 'month');
      const mStart = m.startOf('month').toDate();
      const mEnd = m.endOf('month').toDate();
      const [rentAgg, expAgg] = await Promise.all([
        prisma.payment.aggregate({
          _sum: { amount: true },
          where: {
            category: { in: ['MONTHLY_RENT', 'ADVANCE_RENT', 'OTHER_CHARGES'] },
            paymentDate: { gte: mStart, lte: mEnd },
          },
        }),
        prisma.expense.aggregate({
          _sum: { amount: true },
          where: { expenseDate: { gte: mStart, lte: mEnd } },
        }),
      ]);
      monthlyTrend.push({
        month: m.format('MMM YYYY'),
        rentIncome: Number(rentAgg._sum.amount || 0),
        expenses: Number(expAgg._sum.amount || 0),
      });
    }

    return sendSuccess(
      res,
      {
        dateRange: { startDate, endDate },
        financialSummary: {
          rentIncome: rentIncomeTotal,
          operatingExpenses: expensesTotal,
          netOperatingSurplus: rentIncomeTotal - expensesTotal,
          securityDepositsCollected: depositsCollectedInRange,
          securityDepositLiabilityHeld: Number(heldDepositsAgg._sum.amount || 0),
          refundsIssued: refundsIssuedInRange,
          pendingRentReceivable: pendingRentTotal,
          monthlyRentRoll: Number(activeRentRollAgg._sum.monthlyRent || 0),
        },
        rentRevisions,
        occupancy: {
          activeResidents: activeResidentsCount,
          totalRooms: rooms.length,
          totalBeds,
          occupiedBeds,
          availableBeds: availableBedsList.length,
          occupancyRate: totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0,
          availableBedsList,
          roomOccupancy: rooms.map((r) => ({
            roomNumber: r.roomNumber,
            floor: r.floor,
            roomType: r.roomType,
            capacity: r.beds.length,
            occupied: r.beds.filter((b) => b.status === 'OCCUPIED').length,
            available: r.beds.filter((b) => b.status === 'AVAILABLE').length,
            status: r.status,
          })),
        },
        monthlyTrend,
        categoryWiseExpenses,
        pendingInvoices: pendingInvoices.map((inv) => ({
          ...inv,
          outstanding: Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)),
        })),
        rentPayments,
        expenses,
        admissions,
        checkouts,
        enquiryStats: {
          total: totalEnquiries,
          converted: convertedEnquiries,
          conversionRate: totalEnquiries > 0 ? Math.round((convertedEnquiries / totalEnquiries) * 100) : 0,
          list: enquiries,
        },
        complaintsSummary: {
          total: complaints.length,
          resolved: complaints.filter((c) => ['RESOLVED', 'CLOSED'].includes(c.status)).length,
          open: complaints.filter((c) => ['NEW', 'IN_PROGRESS'].includes(c.status)).length,
          list: complaints,
        },
      },
      'Reports generated'
    );
  } catch (err) {
    next(err);
  }
};

module.exports = { getReports };
