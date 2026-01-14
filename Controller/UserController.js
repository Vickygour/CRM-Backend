const User = require('../Model/UserModel');
const jwt = require('jsonwebtoken');

// Generate JWT Token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '30d',
  });
};

// @desc    Register new user
// @route   POST /api/auth/register
// @access  Public
exports.register = async (req, res) => {
  try {
    const { name, email, password, role, phone } = req.body;

    // Validation
    if (!name || !email || !password || !phone) {
      return res.status(400).json({
        success: false,
        message:
          'Please provide all required fields (name, email, password, phone)',
      });
    }

    // Validate email format
    const emailRegex = /^\S+@\S+\.\S+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email',
      });
    }

    // Validate phone format (10 digits)
    const phoneRegex = /^\d{10}$/;
    if (!phoneRegex.test(phone.replace(/\s/g, ''))) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid 10-digit phone number',
      });
    }

    // Check password length
    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters',
      });
    }

    // Check if user exists by email
    const userExistsByEmail = await User.findOne({ email });
    if (userExistsByEmail) {
      return res.status(400).json({
        success: false,
        message: 'Email already registered',
      });
    }

    // Check if phone already exists
    const userExistsByPhone = await User.findOne({ phone });
    if (userExistsByPhone) {
      return res.status(400).json({
        success: false,
        message: 'Phone number already registered',
      });
    }

    // Create user (password will auto-hash via pre-save hook)
    const user = await User.create({
      name,
      email,
      password,
      phone,
      role: role || 'sales',
      lastLoginIp: req.ip,
      lastLoginDevice: req.headers['user-agent'],
    });

    console.log('✅ User registered successfully:', user._id);

    return res.status(201).json({
      success: true,
      message: 'Registration successful',
      token: generateToken(user._id),
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    console.error('❌ Register Error:', error);

    // Handle duplicate key error (unique constraint)
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern)[0];
      return res.status(400).json({
        success: false,
        message: `${
          field.charAt(0).toUpperCase() + field.slice(1)
        } already exists`,
      });
    }

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    console.log('=== Login Attempt ===');
    console.log('Email:', email);

    // Validation
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password',
      });
    }

    // Get user with password field
    const user = await User.findOne({ email }).select('+password');

    console.log('User found:', user ? '✅ Yes' : '❌ No');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    console.log('Password exists:', user.password ? '✅ Yes' : '❌ No');
    console.log(
      'Password is hashed:',
      user.password?.startsWith('$2') ? '✅ Yes' : '❌ No',
    );

    // Check if password field exists
    if (!user.password) {
      console.error('❌ ERROR: Password field is undefined!');
      return res.status(500).json({
        success: false,
        message:
          'Account configuration error. Please re-register or contact support.',
      });
    }

    // Check if user is active
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message:
          'Your account has been deactivated. Please contact administrator.',
      });
    }

    // Check password using comparePassword method
    console.log('Comparing passwords...');
    const isPasswordMatch = await user.comparePassword(password);
    console.log(
      'Password match:',
      isPasswordMatch ? '✅ Success' : '❌ Failed',
    );

    if (!isPasswordMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    // Update last login
    user.lastLogin = Date.now();
    user.lastLoginIp = req.ip;
    user.lastLoginDevice = req.headers['user-agent'];

    await user.save({ validateBeforeSave: false });

    console.log('✅ Login successful!');

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token: generateToken(user._id),
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        dashboard: user.dashboard,
        permissions: user.permissions,
        isActive: user.isActive,
        lastLogin: user.lastLogin,
      },
    });
  } catch (error) {
    console.error('❌ Login Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get current logged in user
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    return res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    console.error('Get Me Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get all users (Admin/Owner only)
// @route   GET /api/users
// @access  Private (Admin/Owner)
exports.getAllUsers = async (req, res) => {
  try {
    // Pagination
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Filters
    const filter = {};

    // Filter by role
    if (req.query.role) {
      filter.role = req.query.role;
    }

    // Filter by status
    if (req.query.isActive !== undefined) {
      filter.isActive = req.query.isActive === 'true';
    }

    // Search by name, email, or phone
    if (req.query.search) {
      filter.$or = [
        { name: { $regex: req.query.search, $options: 'i' } },
        { email: { $regex: req.query.search, $options: 'i' } },
        { phone: { $regex: req.query.search, $options: 'i' } },
      ];
    }

    // Get total count for pagination
    const total = await User.countDocuments(filter);

    // Fetch users with filters and pagination
    const users = await User.find(filter)
      .select('-password') // Exclude password
      .sort({ createdAt: -1 }) // Sort by newest first
      .limit(limit)
      .skip(skip);

    console.log(`✅ Fetched ${users.length} users (Page ${page})`);

    return res.status(200).json({
      success: true,
      count: users.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      data: users,
    });
  } catch (error) {
    console.error('❌ Get All Users Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get user by ID (Admin/Owner only)
// @route   GET /api/users/:id
// @access  Private (Admin/Owner)
exports.getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    console.log('✅ User fetched:', user._id);

    return res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    console.error('❌ Get User By ID Error:', error);

    // Handle invalid MongoDB ObjectId
    if (error.kind === 'ObjectId') {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID format',
      });
    }

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Update user by ID (Admin/Owner only)
// @route   PUT /api/users/:id
// @access  Private (Admin/Owner)
exports.updateUser = async (req, res) => {
  try {
    const { name, email, phone, role, isActive, permissions, dashboard } =
      req.body;

    // Find user first
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Build update object (only include fields that are provided)
    const updateData = {};

    if (name !== undefined) updateData.name = name;

    // Check email uniqueness
    if (email !== undefined) {
      const emailExists = await User.findOne({
        email,
        _id: { $ne: req.params.id },
      });

      if (emailExists) {
        return res.status(400).json({
          success: false,
          message: 'Email already in use by another user',
        });
      }
      updateData.email = email;
    }

    // Check phone uniqueness
    if (phone !== undefined) {
      // Validate phone format
      const phoneRegex = /^\d{10}$/;
      if (!phoneRegex.test(phone.replace(/\s/g, ''))) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid 10-digit phone number',
        });
      }

      const phoneExists = await User.findOne({
        phone,
        _id: { $ne: req.params.id },
      });

      if (phoneExists) {
        return res.status(400).json({
          success: false,
          message: 'Phone number already in use by another user',
        });
      }
      updateData.phone = phone;
    }

    if (role !== undefined) updateData.role = role;
    if (isActive !== undefined) updateData.isActive = isActive;
    if (permissions !== undefined) updateData.permissions = permissions;
    if (dashboard !== undefined) updateData.dashboard = dashboard;

    // Don't allow password update through this route
    // Use separate change password route for security

    // Update user
    const updatedUser = await User.findByIdAndUpdate(
      req.params.id,
      { $set: updateData },
      {
        new: true, // Return updated document
        runValidators: true, // Run schema validators
      },
    ).select('-password');

    console.log('✅ User updated:', updatedUser._id);

    return res.status(200).json({
      success: true,
      message: 'User updated successfully',
      data: updatedUser,
    });
  } catch (error) {
    console.error('❌ Update User Error:', error);

    // Handle validation errors
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((err) => err.message);
      return res.status(400).json({
        success: false,
        message: messages.join(', '),
      });
    }

    // Handle duplicate key error
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern)[0];
      return res.status(400).json({
        success: false,
        message: `${
          field.charAt(0).toUpperCase() + field.slice(1)
        } already in use`,
      });
    }

    // Handle invalid ObjectId
    if (error.kind === 'ObjectId') {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID format',
      });
    }

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Delete user by ID (Admin/Owner only)
// @route   DELETE /api/users/:id
// @access  Private (Admin/Owner)
exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Prevent deleting yourself
    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own account',
      });
    }

    // Soft delete - just deactivate instead of removing
    // Uncomment below if you want soft delete
    // user.isActive = false;
    // await user.save();

    // Hard delete - completely remove from database
    await User.findByIdAndDelete(req.params.id);

    console.log('✅ User deleted:', req.params.id);

    return res.status(200).json({
      success: true,
      message: 'User deleted successfully',
      data: {},
    });
  } catch (error) {
    console.error('❌ Delete User Error:', error);

    // Handle invalid ObjectId
    if (error.kind === 'ObjectId') {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID format',
      });
    }

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Change password (Self or Admin)
// @route   PUT /api/users/:id/password
// @access  Private
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    // Validation
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Please provide current and new password',
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters',
      });
    }

    // Get user with password
    const user = await User.findById(req.params.id).select('+password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Only allow users to change their own password unless admin
    if (
      user._id.toString() !== req.user._id.toString() &&
      req.user.role !== 'owner' &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to change this password',
      });
    }

    // Verify current password
    const isMatch = await user.comparePassword(currentPassword);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect',
      });
    }

    // Update password (will be hashed by pre-save hook)
    user.password = newPassword;
    await user.save();

    console.log('✅ Password changed for user:', user._id);

    return res.status(200).json({
      success: true,
      message: 'Password changed successfully',
    });
  } catch (error) {
    console.error('❌ Change Password Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Logout user
// @route   POST /api/auth/logout
// @access  Private
exports.logout = async (req, res) => {
  try {
    // In JWT, logout is handled client-side by removing token
    return res.status(200).json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error) {
    console.error('Logout Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
