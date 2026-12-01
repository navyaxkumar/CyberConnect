import { Router } from "express";
import rateLimit from "express-rate-limit";
import { postReport } from "../controllers/communityController.js";
import { protect } from "../middleware/authMiddleware.js";
import { validateRequest } from "../middleware/validateRequest.js";
import { reportCreateRules } from "../validators/communityValidator.js";

const router = Router();
const reportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  keyGenerator: (req) => String(req.user._id),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many reports. Please try again later." },
});

router.post("/", protect, reportLimiter, reportCreateRules, validateRequest, postReport);

export default router;
