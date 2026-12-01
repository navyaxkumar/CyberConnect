import { Router } from "express";
import { register, login, logout, me, csrf, password } from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";
import { authLimiter } from "../middleware/rateLimiter.js";
import { validateRequest } from "../middleware/validateRequest.js";
import { registerRules, loginRules, passwordChangeRules } from "../validators/authValidator.js";

const router = Router();

router.post("/register", authLimiter, registerRules, validateRequest, register);
router.post("/login", authLimiter, loginRules, validateRequest, login);
router.post("/logout", protect, logout);
router.patch("/password", protect, passwordChangeRules, validateRequest, password);
router.get("/me", protect, me);
router.get("/csrf", protect, csrf);

export default router;
