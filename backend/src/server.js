require('dotenv').config();
const app = require('./app');
const prisma = require('./prisma/client');

const PORT = process.env.PORT || 5000;

if (process.env.NODE_ENV === 'production') {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.includes('replace-with') || process.env.JWT_SECRET.length < 32) {
    console.error('FATAL: JWT_SECRET must be set to a strong secret (>= 32 chars) in production.');
    process.exit(1);
  }
  if (!process.env.DATABASE_URL) {
    console.error('FATAL: DATABASE_URL must be set in production.');
    process.exit(1);
  }
}

let server;

const startServer = async () => {
  try {
    await prisma.$connect();
    console.log('Connected to PostgreSQL database via Prisma');
  } catch (err) {
    console.warn('Warning: Could not connect to PostgreSQL on startup:', err.message);
    if (process.env.NODE_ENV === 'production') {
      process.exit(1);
    }
  }

  server = app.listen(PORT, () => {
    console.log(`ONE ROOF Backend Server running on port ${PORT} (${process.env.NODE_ENV || 'development'})`);
  });
};

const shutdown = async (signal) => {
  console.log(`${signal} received. Shutting down gracefully...`);
  if (server) {
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  } else {
    await prisma.$disconnect();
    process.exit(0);
  }
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

startServer();
