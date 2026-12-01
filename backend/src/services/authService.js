import bcrypt from "bcrypt";
import User from "../models/User.js";
import { AppError } from "../middleware/appError.js";

const DUMMY_HASH = await bcrypt.hash("not-a-real-password", 12);

export const registerUser = async ({ username, email, password }) => {
  try {
    return await User.create({ username, email, password });
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError("Username or email is already in use", 409);
    }
    throw error;
  }
};

export const loginUser = async ({ email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select("+password +authVersion");
  const passwordOk = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);

  if (!user || !user.isActive || !passwordOk) {
    throw new AppError("Invalid email or password", 401);
  }

  return user;
};

export const logoutUser = async (userId) => {
  await User.updateOne(
    { _id: userId },
    { $inc: { authVersion: 1 } }
  );
};

export const changePassword = async (userId, { currentPassword, newPassword }) => {
  const user = await User.findById(userId).select("+password +authVersion");
  if (!user || !user.isActive) {
    throw new AppError("Not authenticated", 401);
  }

  const passwordOk = await bcrypt.compare(currentPassword, user.password);
  if (!passwordOk) {
    throw new AppError("Current password is incorrect", 401);
  }

  user.password = newPassword;
  user.authVersion += 1;
  await user.save();
  return user;
};

