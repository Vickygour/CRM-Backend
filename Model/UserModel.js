const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide a name'],
      trim: true,
    },

    email: {
      type: String,
      required: [true, 'Please provide an email'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
      index: true,
    },

    password: {
      type: String,
      required: [true, 'Please provide a password'],
      minlength: 6,
      select: false, // IMPORTANT: never return password by default
    },

    phone: {
      type: String,
      required: [true, 'Please provide a phone number'],
      unique: true,
      trim: true,
    },

    role: {
      type: String,
      enum: ['owner', 'manager', 'sales', 'designer', 'writer', 'developer'],
      default: 'sales',
    },

    permissions: [{ type: String }],
    dashboard: { type: String, default: 'default' },

    // tracking
    lastLogin: Date,
    lastLoginIp: String,
    lastLoginDevice: String,

    isActive: { type: Boolean, default: true },

    // refresh token rotation support (store hash only)
    refreshTokenHash: { type: String, select: false },
    refreshTokenExp: { type: Date, select: false },

    // optional: password reset flow (future)
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExp: { type: Date, select: false },
  },
  { timestamps: true },
);

// Hash password on create/update
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
});

// Compare password
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Create + store refresh token hash (rotation)
userSchema.methods.setRefreshToken = function (refreshToken, expiresAt) {
  const hash = crypto.createHash('sha256').update(refreshToken).digest('hex');
  this.refreshTokenHash = hash;
  this.refreshTokenExp = expiresAt;
};

module.exports = mongoose.model('User', userSchema);
