import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { findUserByEmail, findUserById, addUser } from '../data/store';
import { AuthRequest } from '../middleware/auth.middleware';

const JWT_SECRET =
  process.env.JWT_SECRET || 'velocity_drive_dev_secret_change_in_production_2026';
const JWT_EXPIRES_IN = '7d';

export const register = async (req: Request, res: Response) => {
  try {
    const { email, password, name, phone } = req.body;

    if (!email || !password || !name || String(password).length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Email, full name, and a password of at least 8 characters are required.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existingUser = findUserByEmail(normalizedEmail);
    if (existingUser) {
      return res
        .status(409)
        .json({ success: false, message: 'An account with this email already exists.' });
    }

    const newUser = {
      id: `user-${Date.now()}`,
      email: normalizedEmail,
      passwordHash: bcrypt.hashSync(String(password), 10),
      name: String(name).trim(),
      phone: phone ? String(phone).trim() : '',
      role: 'CUSTOMER' as const,
      environment: 'LIVE' as const,
      isDemo: false,
      createdAt: new Date().toISOString(),
    };

    addUser(newUser);

    const token = jwt.sign(
      { id: newUser.id, email: newUser.email, role: newUser.role, name: newUser.name },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    return res.status(201).json({
      success: true,
      message: 'Registration successful',
      token,
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
        role: newUser.role,
        environment: newUser.environment,
      },
    });
  } catch {
    return res
      .status(500)
      .json({ success: false, message: 'Server error during registration.' });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ success: false, message: 'Please provide email and password.' });
    }

    const user = findUserByEmail(String(email).trim().toLowerCase());
    if (!user || !bcrypt.compareSync(String(password), user.passwordHash)) {
      return res
        .status(401)
        .json({ success: false, message: 'Invalid email or password.' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    return res.status(200).json({
      success: true,
      message: 'Authentication successful',
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        environment: user.environment,
      },
    });
  } catch {
    return res.status(500).json({ success: false, message: 'Server error during login.' });
  }
};

export const getMe = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const user = findUserById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    return res.status(200).json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        environment: user.environment,
        phone: user.phone,
      },
    });
  } catch {
    return res
      .status(500)
      .json({ success: false, message: 'Error retrieving user profile.' });
  }
};
