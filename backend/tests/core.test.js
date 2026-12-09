const test = require('node:test');
const assert = require('node:assert/strict');
const {
  generateResidentCode,
  generatePaymentCode,
  generateInvoiceNumber,
  generateExpenseCode,
  generateComplaintCode,
  generateInventoryCode,
} = require('../src/utils/idGenerator');
const { getPagination, getPaginationMeta } = require('../src/utils/pagination');

test('ID generators produce expected formatted codes', () => {
  const year = new Date().getFullYear();
  assert.equal(generateResidentCode(1), `OR-${year}-0001`);
  assert.equal(generatePaymentCode(42), `PAY-${year}-00042`);
  assert.equal(generateInvoiceNumber(2026, 4, 7), 'INV-202604-0007');
  assert.equal(generateExpenseCode(12), `EXP-${year}-0012`);
  assert.equal(generateComplaintCode(3), `CMP-${year}-0003`);
  assert.equal(generateInventoryCode(9), 'INV-ITEM-0009');
});

test('Pagination utility clamps page and limit safely', () => {
  const p1 = getPagination({ page: '-2', limit: '500' });
  assert.equal(p1.page, 1);
  assert.equal(p1.limit, 100);
  assert.equal(p1.skip, 0);

  const p2 = getPagination({ page: '3', limit: '15' });
  assert.equal(p2.page, 3);
  assert.equal(p2.limit, 15);
  assert.equal(p2.skip, 30);

  const meta = getPaginationMeta(45, 2, 15);
  assert.equal(meta.totalPages, 3);
});
