const prisma = require('../prisma/client');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { getPagination, getPaginationMeta } = require('../utils/pagination');
const { generateInventoryCode } = require('../utils/idGenerator');
const { logActivity } = require('../utils/auditLog');

const listInventory = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const { category, roomId, condition, lowStock, search } = req.query;

    const where = {};
    if (category) where.category = category;
    if (roomId) where.roomId = parseInt(roomId, 10);
    if (condition) where.condition = condition;
    if (search) {
      where.OR = [
        { itemName: { contains: search, mode: 'insensitive' } },
        { itemCode: { contains: search, mode: 'insensitive' } },
        { locationLabel: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [total, items] = await Promise.all([
      prisma.inventoryItem.count({ where }),
      prisma.inventoryItem.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          room: { select: { id: true, roomNumber: true } },
          transactions: {
            take: 5,
            orderBy: { createdAt: 'desc' },
            include: { recordedBy: { select: { fullName: true } } },
          },
        },
      }),
    ]);

    const filtered =
      lowStock === 'true' ? items.filter((i) => i.quantity <= i.minStockLevel) : items;

    const lowStockCount = items.filter((i) => i.quantity <= i.minStockLevel).length;

    return sendSuccess(
      res,
      filtered,
      'Inventory fetched',
      200,
      { ...getPaginationMeta(total, page, limit), lowStockCount }
    );
  } catch (err) {
    next(err);
  }
};

const createInventoryItem = async (req, res, next) => {
  try {
    const {
      itemName,
      category,
      quantity,
      minStockLevel,
      purchaseDate,
      purchasePrice,
      roomId,
      locationLabel,
      condition,
      notes,
    } = req.body;

    const item = await prisma.$transaction(async (tx) => {
      const count = await tx.inventoryItem.count();
      const qty = parseInt(quantity, 10) || 0;

      const created = await tx.inventoryItem.create({
        data: {
          itemCode: generateInventoryCode(count + 1),
          itemName,
          category,
          quantity: qty,
          minStockLevel: parseInt(minStockLevel, 10) || 2,
          purchaseDate: purchaseDate ? new Date(purchaseDate) : null,
          purchasePrice: purchasePrice ? parseFloat(purchasePrice) : null,
          roomId: roomId ? parseInt(roomId, 10) : null,
          locationLabel: locationLabel || null,
          condition: condition || 'GOOD',
          notes: notes || null,
        },
        include: { room: { select: { id: true, roomNumber: true } } },
      });

      await tx.inventoryTransaction.create({
        data: {
          itemId: created.id,
          type: 'PURCHASE',
          quantityDelta: qty,
          previousQty: 0,
          newQty: qty,
          notes: 'Initial item addition',
          recordedById: req.user.id,
        },
      });

      return created;
    });

    return sendSuccess(res, item, 'Inventory item added', 201);
  } catch (err) {
    next(err);
  }
};

const updateInventoryItem = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await prisma.inventoryItem.findUnique({ where: { id } });
    if (!existing) return sendError(res, 'Inventory item not found.', 404);

    const {
      itemName,
      category,
      minStockLevel,
      purchaseDate,
      purchasePrice,
      roomId,
      locationLabel,
      condition,
      notes,
    } = req.body;

    const updated = await prisma.inventoryItem.update({
      where: { id },
      data: {
        ...(itemName !== undefined && { itemName }),
        ...(category !== undefined && { category }),
        ...(minStockLevel !== undefined && { minStockLevel: parseInt(minStockLevel, 10) }),
        ...(purchaseDate !== undefined && { purchaseDate: purchaseDate ? new Date(purchaseDate) : null }),
        ...(purchasePrice !== undefined && { purchasePrice: purchasePrice ? parseFloat(purchasePrice) : null }),
        ...(roomId !== undefined && { roomId: roomId ? parseInt(roomId, 10) : null }),
        ...(locationLabel !== undefined && { locationLabel }),
        ...(condition !== undefined && { condition }),
        ...(notes !== undefined && { notes }),
      },
      include: { room: { select: { id: true, roomNumber: true } } },
    });

    return sendSuccess(res, updated, 'Inventory item updated');
  } catch (err) {
    next(err);
  }
};

const recordInventoryTransaction = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { type, quantityDelta, notes } = req.body;
    const delta = parseInt(quantityDelta, 10);

    const updated = await prisma.$transaction(async (tx) => {
      const item = await tx.inventoryItem.findUnique({ where: { id } });
      if (!item) {
        const err = new Error('Inventory item not found.');
        err.statusCode = 404;
        throw err;
      }

      const effectiveDelta =
        type === 'DAMAGED' || type === 'DISPOSED' ? -Math.abs(delta) : delta;
      const newQty = Math.max(0, item.quantity + effectiveDelta);

      await tx.inventoryTransaction.create({
        data: {
          itemId: id,
          type,
          quantityDelta: effectiveDelta,
          previousQty: item.quantity,
          newQty,
          notes: notes || null,
          recordedById: req.user.id,
        },
      });

      const nextCondition =
        type === 'DAMAGED' && newQty === 0
          ? 'DAMAGED'
          : type === 'DISPOSED' && newQty === 0
          ? 'DISPOSED'
          : item.condition;

      const saved = await tx.inventoryItem.update({
        where: { id },
        data: { quantity: newQty, condition: nextCondition },
      });

      await logActivity(
        {
          userId: req.user.id,
          action: `INVENTORY_${type}`,
          entityType: 'InventoryItem',
          entityId: id,
          description: `${type} on ${item.itemName}: ${item.quantity} -> ${newQty}`,
          ipAddress: req.ip,
        },
        tx
      );

      return saved;
    });

    return sendSuccess(res, updated, 'Inventory updated successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listInventory,
  createInventoryItem,
  updateInventoryItem,
  recordInventoryTransaction,
};
