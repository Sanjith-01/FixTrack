import mongoose from 'mongoose';

const shopSchema = new mongoose.Schema(
  {
    shopName: { type: String, required: true, trim: true },
    ownerName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true },
    category: {
      type: String,
      enum: ['ELECTRONICS', 'TAILOR', 'BIKE', 'APPLIANCE'],
      required: true,
    },
    address: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

const Shop = mongoose.model('Shop', shopSchema);

export default Shop;
