import express from 'express';
import bcrypt from 'bcryptjs';
import { authenticate, requireRole } from '../middleware/auth.js';
import { Business } from '../models/Business.js';
import { User } from '../models/User.js';

const router = express.Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const business = await Business.findById(req.user.businessId);
    const team =
      req.user.role === 'manager'
        ? await User.find({ businessId: req.user.businessId }).select('-passwordHash -resetPasswordToken')
        : [];
    res.json({ business, team });
  } catch (err) {
    next(err);
  }
});

router.put('/business', requireRole('manager'), async (req, res, next) => {
  try {
    const allowed = [
      'name',
      'category',
      'tagline',
      'email',
      'phone',
      'address',
      'currency',
      'operatingModel',
      'deliveryOptions',
      'paymentSettings',
      'socialIntegrations',
      'lowStockDefaultThreshold',
    ];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }

    const business = await Business.findByIdAndUpdate(
      req.user.businessId,
      { $set: updates },
      { returnDocument: 'after', runValidators: true }
    );
    res.json({ business });
  } catch (err) {
    next(err);
  }
});

router.post('/team', requireRole('manager'), async (req, res, next) => {
  try {
    const { name, email, password, phone = '', role = 'employee' } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }
    const existing = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ error: 'A user with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const member = await User.create({
      businessId: req.user.businessId,
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      passwordHash,
      role: role === 'manager' ? 'manager' : 'employee',
      phone,
    });

    res.status(201).json({ member: member.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

router.patch('/team/:id', requireRole('manager'), async (req, res, next) => {
  try {
    const member = await User.findOne({ _id: req.params.id, businessId: req.user.businessId });
    if (!member) return res.status(404).json({ error: 'Team member not found.' });
    if (req.body.isActive !== undefined) member.isActive = Boolean(req.body.isActive);
    await member.save();
    res.json({ member: member.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

router.put('/account', async (req, res, next) => {
  try {
    const { name, phone, currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    if (name) user.name = String(name).trim();
    if (phone !== undefined) user.phone = String(phone).trim();

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ error: 'Current password is required to set a new password.' });
      }
      const ok = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!ok) return res.status(400).json({ error: 'Current password is incorrect.' });
      if (String(newPassword).length < 6) {
        return res.status(400).json({ error: 'New password must be at least 6 characters.' });
      }
      user.passwordHash = await bcrypt.hash(newPassword, 10);
    }

    await user.save();
    res.json({ user: user.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

export default router;
