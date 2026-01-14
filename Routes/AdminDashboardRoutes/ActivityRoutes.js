const express = require('express');
const router = express.Router();
const {
  getDashboardOverview,
  getLeadAnalytics,
  getTaskAnalytics,
  getUserPerformance,
} = require('../../Controller/AdminDashboardController/ActivityController');
const { protect, authorize } = require('../../middleware/auth');

// Protect all routes
router.use(protect);

// Main dashboard overview
router.get('/overview', getDashboardOverview);

// Lead analytics
router.get('/leads/analytics', getLeadAnalytics);

// Task analytics
router.get('/tasks/analytics', getTaskAnalytics);

// User performance (Owner/Manager only)
router.get(
  '/performance/:userId',
  authorize('owner', 'manager'),
  getUserPerformance,
);

module.exports = router;
