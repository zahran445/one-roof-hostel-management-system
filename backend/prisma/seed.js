const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

/**
 * Production-safe database bootstrap script.
 * Seeds initial Roles, Owner/Admin accounts, Hostel Settings, Room Types,
 * Expense Categories, and Complaint Categories without exposing personal data.
 */
async function main() {
  console.log('Bootstrapping ONE ROOF Hostel Management System database...');

  // 1. Roles
  const ownerRole = await prisma.role.upsert({
    where: { name: 'OWNER' },
    update: {},
    create: { name: 'OWNER', description: 'Hostel Owner with full access' },
  });

  const adminRole = await prisma.role.upsert({
    where: { name: 'ADMIN' },
    update: {},
    create: { name: 'ADMIN', description: 'Hostel Manager / Admin' },
  });

  // 2. Initial Admin Accounts (change passwords after first login)
  const ownerPassword = await bcrypt.hash(process.env.SEED_OWNER_PASSWORD || 'Owner@123', 10);
  const adminPassword = await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD || 'Admin@123', 10);

  await prisma.user.upsert({
    where: { email: process.env.SEED_OWNER_EMAIL || 'owner@oneroof.com' },
    update: {},
    create: {
      fullName: 'Zahran',
      email: process.env.SEED_OWNER_EMAIL || 'owner@oneroof.com',
      phone: '',
      passwordHash: ownerPassword,
      roleId: ownerRole.id,
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { email: process.env.SEED_ADMIN_EMAIL || 'admin@oneroof.com' },
    update: {},
    create: {
      fullName: 'Hostel Manager',
      email: process.env.SEED_ADMIN_EMAIL || 'admin@oneroof.com',
      phone: '',
      passwordHash: adminPassword,
      roleId: adminRole.id,
      isActive: true,
    },
  });

  // 3. Default Hostel Settings
  await prisma.hostelSetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      hostelName: "ONE ROOF Men's Hostel",
      address: 'Update hostel address in Settings',
      contactNumber: '',
      email: 'contact@oneroofhostel.com',
      defaultMonthlyRent: 2800,
      paymentDueDay: 5,
      lateFeeEnabled: false,
      lateFeeAmount: 200,
      lateFeeGraceDays: 5,
      currencySymbol: '₹',
    },
  });

  // 4. Room Types
  const roomTypes = [
    { name: 'Shared', description: 'Standard shared hostel room', defaultRent: 2800 },
    { name: 'Special', description: 'Special large sharing room', defaultRent: 2800 },
    { name: 'Hall', description: 'Hall / dormitory space', defaultRent: 2800 },
    { name: 'Store Room', description: 'Storage space (no beds)', defaultRent: 0 },
  ];
  for (const rt of roomTypes) {
    await prisma.roomType.upsert({
      where: { name: rt.name },
      update: {},
      create: rt,
    });
  }

  // 5. Expense Categories
  const expCategories = [
    'Electricity',
    'Water',
    'Internet',
    'Cleaning',
    'Maintenance',
    'Laundry',
    'Food',
    'Repairs',
    'Other',
  ];
  for (const name of expCategories) {
    await prisma.expenseCategory.upsert({
      where: { name },
      update: {},
      create: { name, description: `${name} related hostel expenses` },
    });
  }

  // 6. Complaint Categories
  const cmpCategories = [
    'Electricity',
    'Water',
    'Wi-Fi',
    'Bathroom',
    'Cleaning',
    'Furniture',
    'Plumbing',
    'Other',
  ];
  for (const name of cmpCategories) {
    await prisma.complaintCategory.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  console.log('ONE ROOF production bootstrap completed successfully!');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
