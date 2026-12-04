import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Shop from '../models/Shop.js';
import { AppError } from '../middleware/errorHandler.js';

const signShopToken = (shopId) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new AppError('JWT_SECRET environment variable is not configured', 500);
  }
  return jwt.sign({ shopId }, secret, { expiresIn: '7d' });
};

const sanitizeShop = (shop) => ({
  _id: shop._id,
  shopName: shop.shopName,
  ownerName: shop.ownerName,
  email: shop.email,
  phone: shop.phone,
  category: shop.category,
  address: shop.address,
  createdAt: shop.createdAt,
  updatedAt: shop.updatedAt,
});

const register = async (req, res, next) => {
  try {
    const { shopName, ownerName, email, phone, category, address, password } = req.body;

    const existing = await Shop.findOne({ email });
    if (existing) {
      throw new AppError('An account with this email already exists', 409);
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const shop = await Shop.create({
      shopName,
      ownerName,
      email,
      phone,
      category,
      address,
      passwordHash,
    });

    const token = signShopToken(shop._id);

    res.status(201).json({
      success: true,
      token,
      shop: sanitizeShop(shop),
    });
  } catch (err) {
    next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const shop = await Shop.findOne({ email });
    if (!shop) {
      throw new AppError('Invalid email or password', 401);
    }

    const isMatch = await bcrypt.compare(password, shop.passwordHash);
    if (!isMatch) {
      throw new AppError('Invalid email or password', 401);
    }

    const token = signShopToken(shop._id);

    res.json({
      success: true,
      token,
      shop: sanitizeShop(shop),
    });
  } catch (err) {
    next(err);
  }
};

const me = async (req, res, next) => {
  try {
    res.json({
      success: true,
      shop: sanitizeShop(req.shop),
    });
  } catch (err) {
    next(err);
  }
};

export { register, login, me };
