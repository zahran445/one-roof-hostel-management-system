const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');

const { apiLimiter } = require('./middleware/rateLimiter');
const { errorHandler } = require('./middleware/errorHandler');
const { sendError } = require('./utils/apiResponse');

const authRoutes = require('./routes/authRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const residentRoutes = require('./routes/residentRoutes');
const roomRoutes = require('./routes/roomRoutes');
const enquiryRoutes = require('./routes/enquiryRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const expenseRoutes = require('./routes/expenseRoutes');
const complaintRoutes = require('./routes/complaintRoutes');
const visitorRoutes = require('./routes/visitorRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const inventoryRoutes = require('./routes/inventoryRoutes');
const reportRoutes = require('./routes/reportRoutes');
const settingRoutes = require('./routes/settingRoutes');

const app = express();

// Trust reverse proxy headers (Render, Railway, Nginx, Cloudflare)
app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting on API
app.use('/api', apiLimiter);

// Serve non-sensitive public assets (hostel logo, complaint photos, expense bills, profile avatars)
// Sensitive resident ID documents are NOT exposed statically; they are served via authenticated /api/residents/:id/documents/:docId
const uploadDir = path.resolve(__dirname, '..', process.env.UPLOAD_DIR || 'uploads');
app.use('/uploads/logo', express.static(path.join(uploadDir, 'logo')));
app.use('/uploads/complaints', express.static(path.join(uploadDir, 'complaints')));
app.use('/uploads/expenses', express.static(path.join(uploadDir, 'expenses')));
app.use('/uploads/profiles', express.static(path.join(uploadDir, 'profiles')));

const prisma = require('./prisma/client');

app.get('/api/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      success: true,
      message: 'ONE ROOF API is healthy',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(503).json({
      success: false,
      message: 'Database connection unavailable',
      database: 'disconnected',
      timestamp: new Date().toISOString(),
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/residents', residentRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/enquiries', enquiryRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/visitors', visitorRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/settings', settingRoutes);

app.use((req, res) => {
  return sendError(res, `Route ${req.originalUrl} not found.`, 404);
});

app.use(errorHandler);

module.exports = app;
