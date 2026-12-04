import jwt from 'jsonwebtoken';
import Shop from '../models/Shop.js';

const authenticateShop = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        errors: [],
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication token missing',
        errors: [],
      });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return res.status(500).json({
        success: false,
        message: 'Server authentication configuration error',
        errors: [],
      });
    }

    const payload = jwt.verify(token, secret);
    const shop = await Shop.findById(payload.shopId).select('-passwordHash');
    if (!shop) {
      return res.status(401).json({
        success: false,
        message: 'Shop account not found',
        errors: [],
      });
    }

    req.shopId = shop._id;
    req.shop = shop;
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token',
      errors: [],
    });
  }
};

export default authenticateShop;
