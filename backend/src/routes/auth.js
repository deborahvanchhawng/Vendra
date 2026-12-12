import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { Business } from '../models/Business.js';
import { User } from '../models/User.js';
import { authenticate } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { seedSampleCatalogForBusiness } from '../services/seedService.js';

const router = express.Router();

// Slows down password guessing and reset-code guessing.
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, keyPrefix: 'auth' });

function signToken(user) {
  return jwt.sign(
    { userId: user._id.toString(), businessId: user.businessId.toString(), role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function hashResetCode(code) {
  return crypto.createHash('sha256').update(String(code).trim().toUpperCase()).digest('hex');
}

function sameHash(a, b) {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

router.post('/register', authLimiter, async (req, res, next) => {
  let business = null;
  try {
    const {
      name,
      email,
      password,
      phone = '',
      businessName,
      businessCategory = 'Boutique',
      seedSampleData = false,
    } = req.body;

    if (!name || !email || !password || !businessName) {
      return res.status(400).json({
        error: 'Name, email, password, and business name are required.',
      });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const existing = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    business = await Business.create({
      name: String(businessName).trim(),
      category: businessCategory,
      email: String(email).toLowerCase().trim(),
      phone,
    });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      businessId: business._id,
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      passwordHash,
      role: 'manager',
      phone,
    });

    if (seedSampleData) {
      await seedSampleCatalogForBusiness(business._id, user._id);
    }

    const token = signToken(user);
    res.status(201).json({
      token,
      user: user.toSafeJSON(),
      business,
    });
  } catch (err) {
    // A registration that fails after the business row was written must not
    // leave an owner-less business behind.
    if (business) {
      try {
        const owners = await User.countDocuments({ businessId: business._id });
        if (owners === 0) await Business.deleteOne({ _id: business._id });
      } catch {
        // Best effort: never mask the original error.
      }
    }
    next(err);
  }
});


router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const business = await Business.findById(user.businessId);
    const token = signToken(user);

    res.json({
      token,
      user: user.toSafeJSON(),
      business,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/forgot-password', authLimiter, async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Please enter your email address.' });
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (!user) {
      return res.json({
        message: 'If an account matches this email, a reset code has been generated.',
      });
    }

    const resetToken = crypto.randomBytes(4).toString('hex').toUpperCase();
    // Only the hash is stored, so a database leak does not reveal reset codes.
    user.resetPasswordToken = hashResetCode(resetToken);
    user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    res.json({
      message: 'Password reset code generated.',
      // Returned in non-SMTP dev/demo mode so users can complete reset immediately
      resetCode: env.nodeEnv !== 'production' ? resetToken : undefined,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', authLimiter, async (req, res, next) => {
  try {
    const { email, resetCode, newPassword } = req.body;
    if (!email || !resetCode || !newPassword) {
      return res.status(400).json({ error: 'Email, reset code, and new password are required.' });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }

    const user = await User.findOne({
      email: String(email).toLowerCase().trim(),
      resetPasswordExpires: { $gt: new Date() },
    });

    if (!user || !user.resetPasswordToken || !sameHash(hashResetCode(resetCode), user.resetPasswordToken)) {
      return res.status(400).json({ error: 'Invalid or expired reset code.' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    await user.save();

    res.json({ message: 'Password updated successfully. You can now sign in.' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    const business = await Business.findById(req.user.businessId);
    res.json({ user: user.toSafeJSON(), business });
  } catch (err) {
    next(err);
  }
});

export default router;
