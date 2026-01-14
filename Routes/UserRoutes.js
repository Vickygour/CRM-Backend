const express = require('express');
const router = express.Router();
const {
  register,
  login,
  getMe,
  logout,
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
  changePassword,
} = require('../Controller/UserController');
const { protect, authorize } = require('../Middleware/auth');

// ========================================
// 🔓 PUBLIC ROUTES (No Auth Required)
// ========================================

// Register new user
router.post('/register', register);

// Login user
router.post('/login', login);

// ========================================
// 🔒 PROTECTED ROUTES (Auth Required)
// ========================================

// Get current logged in user profile
router.get('/me', protect, getMe);

// Logout user
router.post('/logout', protect, logout);

// Change own password or admin can change any password
router.put('/users/:id/password', protect, changePassword);

// ========================================
// 👑 ADMIN/OWNER ONLY ROUTES
// ========================================

// Get all users with pagination, filters & search
router.get('/users', protect, authorize('owner', 'admin'), getAllUsers);

// Get single user by ID
router.get('/users/:id', protect, authorize('owner', 'admin'), getUserById);

// Update user by ID
router.put('/users/:id', protect, authorize('owner', 'admin'), updateUser);

// Delete user by ID
router.delete('/users/:id', protect, authorize('owner', 'admin'), deleteUser);

module.exports = router;
