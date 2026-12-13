import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import { userRepository as defaultUserRepository } from '../repositories/userRepository.js';

const signToken = (user) =>
  jwt.sign(
    {
      sub: user.id,
      role: user.role,
      email: user.email,
      name: user.name,
      phone: user.phone,
    },
    env.jwtSecret,
    { expiresIn: '7d' }
  );

export const createAuthService = ({ userRepository = defaultUserRepository } = {}) => ({
  async register({ name, phone, email, password }) {
    const existing = await userRepository.findByEmail(email);
    if (existing) {
      throw new AppError(409, 'Email is already registered', 'EMAIL_IN_USE');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await userRepository.createUser({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim().toLowerCase(),
      passwordHash,
      role: 'customer',
    });

    const token = signToken(user);
    return { token, user };
  },

  async login({ email, password }) {
    const user = await userRepository.findByEmail(email.trim().toLowerCase());
    if (!user) {
      throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      phone: user.phone,
      email: user.email,
      role: user.role,
      created_at: user.created_at,
    };

    const token = signToken(safeUser);
    return { token, user: safeUser };
  },

  async getCurrentUser(userId) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
    }
    return user;
  },
});

export const authService = createAuthService();
