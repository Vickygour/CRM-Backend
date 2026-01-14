// STEP 1: Load dotenv FIRST - before any other imports
require('dotenv').config();

// STEP 2: Then import everything else
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const authRoutes = require('./Routes/UserRoutes');
const LeadsRoutes = require('./Routes/LeadRoutes');
const TaskRoutes = require('./Routes/TaskRoutes');
const FileRoutes = require('./Routes/FileRoutes');
const AdminDashboardRoutes = require('./Routes/AdminDashboardRoutes/ActivityRoutes');

// Debug: Check if env variables loaded
// console.log('=== Environment Variables Check ===');
// console.log('MONGO_URI:', process.env.MONGO_URI ? 'SET' : 'NOT SET');
// console.log('CLOUDINARY_CLOUD_NAME:', process.env.CLOUDINARY_CLOUD_NAME);
// console.log('CLOUDINARY_API_KEY:', process.env.CLOUDINARY_API_KEY);
// console.log(
//   'CLOUDINARY_API_SECRET:',
//   process.env.CLOUDINARY_API_SECRET ? 'SET' : 'NOT SET',
// );
// console.log('===================================');

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());

// MongoDB Connection
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log('✅ MongoDB Connected Successfully'))
  .catch((err) => console.error('❌ MongoDB Connection Error:', err.message));

// Basic test route
app.get('/', (req, res) => {
  res.json({
    message: 'CRM API is running!',
    cloudinaryConfigured: !!(
      process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY
    ),
  });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/leads', LeadsRoutes);
app.use('/api/tasks', TaskRoutes);
app.use('/api/files', FileRoutes);
app.use('/api/dashboard', AdminDashboardRoutes);

// Error handler
app.use((err, req, res, next) => {
  console.error('Server Error:', err);
  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || 'Server Error',
  });
});

// Server Port
const PORT = process.env.PORT || 5000;

// Start Server
app.listen(PORT, () => {
  console.log(`🚀 Server is running on http://192.168.1.4:${PORT}`);
});
