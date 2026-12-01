import { setAuthCookie, clearAuthCookie, CSRF_COOKIE_NAME } from "../utils/generateToken.js";
import { registerUser, loginUser, logoutUser, changePassword } from "../services/authService.js";

export const register = async (req, res) => {
  const { username, email, password } = req.body;
  const user = await registerUser({ username, email, password });
  setAuthCookie(res, user._id, user.authVersion);
  res.status(201).json({ user });
};

export const login = async (req, res) => {
  const { email, password } = req.body;
  const user = await loginUser({ email, password });
  setAuthCookie(res, user._id, user.authVersion);
  res.json({ user });
};

export const logout = async (req, res) => {
  await logoutUser(req.user._id);
  clearAuthCookie(res);
  res.json({ message: "Logged out" });
};

export const password = async (req, res) => {
  const user = await changePassword(req.user._id, req.body);
  clearAuthCookie(res);
  res.json({ message: "Password changed. Please log in again.", user });
};

export const me = (req, res) => {
  res.json({ user: req.user });
};

export const csrf = (req, res) => {
  res.json({ csrfToken: req.cookies[CSRF_COOKIE_NAME] });
};
