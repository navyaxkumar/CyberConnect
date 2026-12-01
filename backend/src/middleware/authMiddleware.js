import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { COOKIE_NAME } from "../utils/generateToken.js";
import { AppError } from "./appError.js";

export const protect = async (req, res, next) => {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return next(new AppError("Not authenticated", 401));

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    return next(new AppError("Not authenticated", 401));
  }

  const user = await User.findById(payload.id).select("+authVersion");
  if (!user || !user.isActive) return next(new AppError("Not authenticated", 401));
  if (!Object.hasOwn(payload, "authVersion") || payload.authVersion !== user.authVersion) {
    return next(new AppError("Not authenticated", 401));
  }

  req.user = user;
  next();
};

export const optionalProtect = async (req, _res, next) => {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return next();

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    return next();
  }

  try {
    const user = await User.findById(payload.id).select("+authVersion");
    if (user && user.isActive && payload.authVersion === user.authVersion) req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};
