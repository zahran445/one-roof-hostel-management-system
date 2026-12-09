const dayjs = require('dayjs');
const prisma = require('../prisma/client');
const { sendSuccess } = require('../utils/apiResponse');

const getDashboardData = async (req, res, next) => {
  try {
    const now = dayjs();
    const startOfMonth = now.startOf('month').toDate();
    const endOfMonth = now.endOf('month').toDate();
    const next1Month = now.add(1, 'month').endOf('day').toDate();

    const [
      totalRooms,
      totalBeds,
      occupiedBeds,
      maintenanceBeds,
      activeResidents,
      monthlyRentAgg,
      pendingInvoices,
      monthlyExpenseAgg,
      recentPayments,
      pendingPaymentsList,
      upcomingCheckouts,
      recentEnquiries,
      pendingComplaints,
      recentActivities,
      roomsOverview,
      activeRentRollAgg,
      recentRentRevisions,
    ] = await Promise.all([
      prisma.room.count({ where: { isDeleted: false } }),
      prisma.bed.count({ where: { room: { isDeleted: false } } }),
      prisma.bed.count({ where: { status: 'OCCUPIED', room: { isDeleted: false } } }),
      prisma.bed.count({ where: { status: 'MAINTENANCE', room: { isDeleted: false } } }),
      prisma.resident.count({ where: { status: 'ACTIVE', isDeleted: false } }),
      prisma.payment.aggregate({
        _sum: { amount: true },
        where: {
          category: { in: ['MONTHLY_RENT', 'ADVANCE_RENT', 'OTHER_CHARGES'] },
          paymentDate: { gte: startOfMonth, lte: endOfMonth },
        },
      }),
      prisma.rentInvoice.findMany({
        where: { status: { in: ['PENDING', 'PARTIAL', 'OVERDUE'] } },
        select: { totalAmount: true, paidAmount: true },
      }),
      prisma.expense.aggregate({
        _sum: { amount: true },
        where: { expenseDate: { gte: startOfMonth, lte: endOfMonth } },
      }),
      prisma.payment.findMany({
        take: 6,
        orderBy: { paymentDate: 'desc' },
        include: {
          resident: { select: { id: true, fullName: true, residentCode: true } },
        },
      }),
      prisma.rentInvoice.findMany({
        where: { status: { in: ['PENDING', 'PARTIAL', 'OVERDUE'] } },
        take: 6,
        orderBy: { dueDate: 'asc' },
        include: {
          resident: { select: { id: true, fullName: true, residentCode: true, phone: true } },
        },
      }),
      prisma.resident.findMany({
        where: {
          status: 'ACTIVE',
          isDeleted: false,
          expectedCheckoutAt: { gte: now.startOf('day').toDate(), lte: next1Month },
        },
        take: 5,
        orderBy: { expectedCheckoutAt: 'asc' },
        include: {
          currentBed: { include: { room: { select: { roomNumber: true } } } },
        },
      }),
      prisma.enquiry.findMany({
        take: 5,
        orderBy: { enquiryDate: 'desc' },
      }),
      prisma.complaint.findMany({
        where: { status: { in: ['NEW', 'IN_PROGRESS'] } },
        take: 5,
        orderBy: { complaintDate: 'desc' },
        include: {
          resident: { select: { fullName: true } },
          room: { select: { roomNumber: true } },
        },
      }),
      prisma.activityLog.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { fullName: true } } },
      }),
      prisma.room.findMany({
        where: { isDeleted: false },
        include: {
          beds: { select: { id: true, status: true } },
        },
        orderBy: { roomNumber: 'asc' },
      }),
      prisma.resident.aggregate({
        _sum: { monthlyRent: true },
        where: { status: 'ACTIVE', isDeleted: false },
      }),
      prisma.rentRevision
        ? prisma.rentRevision.findMany({
            take: 5,
            orderBy: { effectiveDate: 'desc' },
            include: {
              resident: { select: { fullName: true, residentCode: true } },
              changedBy: { select: { fullName: true } },
            },
          })
        : Promise.resolve([]),
    ]);

    const availableBeds = Math.max(0, totalBeds - occupiedBeds - maintenanceBeds);
    const pendingRentTotal = pendingInvoices.reduce(
      (sum, inv) => sum + Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)),
      0
    );

    // 6-month Income (Rent) vs Expenses chart data
    const chartData = [];
    for (let i = 5; i >= 0; i--) {
      const m = now.subtract(i, 'month');
      const mStart = m.startOf('month').toDate();
      const mEnd = m.endOf('month').toDate();

      const [inc, exp] = await Promise.all([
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

      chartData.push({
        month: m.format('MMM YYYY'),
        rentCollected: Number(inc._sum.amount || 0),
        expenses: Number(exp._sum.amount || 0),
      });
    }

    return sendSuccess(
      res,
      {
        summary: {
          totalRooms,
          totalBeds,
          occupiedBeds,
          availableBeds,
          maintenanceBeds,
          activeResidents,
          monthlyRentCollection: Number(monthlyRentAgg._sum.amount || 0),
          monthlyRentRoll: Number(activeRentRollAgg._sum.monthlyRent || 0),
          pendingRent: pendingRentTotal,
          monthlyExpenses: Number(monthlyExpenseAgg._sum.amount || 0),
          occupancyRate: totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0,
        },
        chartData,
        occupancyOverview: roomsOverview.map((r) => ({
          id: r.id,
          roomNumber: r.roomNumber,
          floor: r.floor,
          roomType: r.roomType,
          status: r.status,
          totalBeds: r.beds.length,
          occupiedBeds: r.beds.filter((b) => b.status === 'OCCUPIED').length,
          availableBeds: r.beds.filter((b) => b.status === 'AVAILABLE').length,
          maintenanceBeds: r.beds.filter((b) => b.status === 'MAINTENANCE').length,
        })),
        recentPayments,
        pendingPayments: pendingPaymentsList.map((inv) => ({
          ...inv,
          outstanding: Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)),
        })),
        upcomingCheckouts,
        recentEnquiries,
        pendingComplaints,
        recentActivities,
        recentRentRevisions,
      },
      'Dashboard data fetched'
    );
  } catch (err) {
    next(err);
  }
};

module.exports = { getDashboardData };
