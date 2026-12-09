const dayjs = require('dayjs');
const prisma = require('../prisma/client');
const { sendSuccess, sendError } = require('../utils/apiResponse');

const getNotificationsOverview = async (req, res, next) => {
  try {
    const now = dayjs();
    const today = now.startOf('day').toDate();
    const next7Days = now.add(7, 'day').endOf('day').toDate();

    const [
      announcements,
      reminders,
      pendingRentInvoices,
      upcomingCheckouts,
      enquiryFollowUps,
    ] = await Promise.all([
      prisma.announcement.findMany({
        orderBy: { announcementDate: 'desc' },
        include: { createdBy: { select: { fullName: true } } },
      }),
      prisma.reminder.findMany({
        orderBy: [{ isCompleted: 'asc' }, { dueDate: 'asc' }],
        include: { createdBy: { select: { fullName: true } } },
      }),
      prisma.rentInvoice.findMany({
        where: { status: { in: ['PENDING', 'PARTIAL', 'OVERDUE'] } },
        take: 15,
        orderBy: { dueDate: 'asc' },
        include: { resident: { select: { id: true, fullName: true, residentCode: true, phone: true } } },
      }),
      prisma.resident.findMany({
        where: {
          status: 'ACTIVE',
          isDeleted: false,
          expectedCheckoutAt: { gte: today, lte: next7Days },
        },
        include: { currentBed: { include: { room: { select: { roomNumber: true } } } } },
      }),
      prisma.enquiry.findMany({
        where: {
          status: { notIn: ['CONVERTED', 'REJECTED'] },
          followUpDate: { lte: next7Days },
        },
        orderBy: { followUpDate: 'asc' },
      }),
    ]);

    const activeAnnouncements = announcements.filter(
      (a) => a.isActive && (!a.expiryDate || dayjs(a.expiryDate).isAfter(now.subtract(1, 'day')))
    );

    return sendSuccess(
      res,
      {
        announcements,
        activeAnnouncements,
        reminders,
        systemAlerts: {
          rentReminders: pendingRentInvoices.map((inv) => ({
            id: inv.id,
            invoiceNumber: inv.invoiceNumber,
            resident: inv.resident,
            dueDate: inv.dueDate,
            outstanding: Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)),
            status: inv.status,
          })),
          checkoutReminders: upcomingCheckouts,
          enquiryFollowUps,
        },
      },
      'Notifications & reminders fetched'
    );
  } catch (err) {
    next(err);
  }
};

const createAnnouncement = async (req, res, next) => {
  try {
    const { title, message, announcementDate, expiryDate, isActive } = req.body;
    const item = await prisma.announcement.create({
      data: {
        title,
        message,
        announcementDate: announcementDate ? new Date(announcementDate) : new Date(),
        expiryDate: expiryDate ? new Date(expiryDate) : null,
        isActive: isActive !== undefined ? Boolean(isActive) : true,
        createdById: req.user.id,
      },
    });
    return sendSuccess(res, item, 'Announcement created', 201);
  } catch (err) {
    next(err);
  }
};

const updateAnnouncement = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { title, message, announcementDate, expiryDate, isActive } = req.body;
    const updated = await prisma.announcement.update({
      where: { id },
      data: {
        ...(title !== undefined && { title }),
        ...(message !== undefined && { message }),
        ...(announcementDate !== undefined && { announcementDate: new Date(announcementDate) }),
        ...(expiryDate !== undefined && { expiryDate: expiryDate ? new Date(expiryDate) : null }),
        ...(isActive !== undefined && { isActive: Boolean(isActive) }),
      },
    });
    return sendSuccess(res, updated, 'Announcement updated');
  } catch (err) {
    next(err);
  }
};

const deleteAnnouncement = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    await prisma.announcement.delete({ where: { id } });
    return sendSuccess(res, null, 'Announcement deleted');
  } catch (err) {
    next(err);
  }
};

const createReminder = async (req, res, next) => {
  try {
    const { title, description, dueDate, type } = req.body;
    const item = await prisma.reminder.create({
      data: {
        title,
        description: description || null,
        dueDate: new Date(dueDate),
        type: type || 'GENERAL',
        createdById: req.user.id,
      },
    });
    return sendSuccess(res, item, 'Reminder created', 201);
  } catch (err) {
    next(err);
  }
};

const toggleReminder = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await prisma.reminder.findUnique({ where: { id } });
    if (!existing) return sendError(res, 'Reminder not found.', 404);

    const updated = await prisma.reminder.update({
      where: { id },
      data: {
        isCompleted: !existing.isCompleted,
        completedAt: !existing.isCompleted ? new Date() : null,
      },
    });
    return sendSuccess(res, updated, 'Reminder status updated');
  } catch (err) {
    next(err);
  }
};

const deleteReminder = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    await prisma.reminder.delete({ where: { id } });
    return sendSuccess(res, null, 'Reminder deleted');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getNotificationsOverview,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  createReminder,
  toggleReminder,
  deleteReminder,
};
