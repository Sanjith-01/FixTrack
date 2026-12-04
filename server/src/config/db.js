import mongoose from 'mongoose';

const connectDB = async () => {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error('MONGO_URI environment variable is required');
  }
  const conn = await mongoose.connect(uri);
  return conn;
};

export default connectDB;
