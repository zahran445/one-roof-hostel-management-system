const dayjs = require('dayjs');
const prisma = require('../prisma/client');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { getPagination, getPaginationMeta } = require('../utils/pagination');

const listVisitors = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const { search, residentId, date, activeOnly } = req.query;

    const where = {};
    if (residentId) where.residentId = parseInt(residentId, 10);
    if (activeOnly === 'true') where.exitTime = null;
    if (date) {
      where.visitDate = {
        gte: dayjs(date).startOf('day').toDate(),
        lte: dayjs(date).endOf('day').toDate(),
      };
    }
    if (search) {
      where.OR = [
        { visitorName: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { resident: { fullName: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [total, visitors] = await Promise.all([
      prisma.visitor.count({ where }),
      prisma.visitor.findMany({
        where,
        skip,
        take: limit,
        orderBy: { entryTime: 'desc' },
        include: {
          resident: {
            select: {
              id: true,
              residentCode: true,
              fullName: true,
              currentBed: { select: { room: { select: { roomNumber: true } } } },
            },
          },
        },
      }),
    ]);

    return sendSuccess(res, visitors, 'Visitors fetched', 200, getPaginationMeta(total, page, limit));
  } catch (err) {
    next(err);
  }
};

const registerVisitor = async (req, res, next) => {
  try {
    const { visitorName, phone, residentId, purpose, visitDate, entryTime, notes } = req.body;
    const visitor = await prisma.visitor.create({
      data: {
        visitorName,
        phone,
        residentId: parseInt(residentId, 10),
        purpose,
        visitDate: visitDate ? new Date(visitDate) : new Date(),
        entryTime: entryTime ? new Date(entryTime) : new Date(),
        notes: notes || null,
      },
      include: {
        resident: { select: { id: true, fullName: true } },
      },
    });
    return sendSuccess(res, visitor, 'Visitor registered', 201);
  } catch (err) {
    next(err);
  }
};

const markExit = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await prisma.visitor.findUnique({ where: { id } });
    if (!existing) return sendError(res, 'Visitor record not found.', 404);

    const updated = await prisma.visitor.update({
      where: { id },
      data: { exitTime: req.body.exitTime ? new Date(req.body.exitTime) : new Date() },
    });
    return sendSuccess(res, updated, 'Visitor exit recorded');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listVisitors,
  registerVisitor,
  markExit,
};
