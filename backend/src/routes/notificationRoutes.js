import { Router } from "express";
import { getNotifications, readAllNotifications, readNotification } from "../controllers/communityController.js";
import { protect } from "../middleware/authMiddleware.js";
import { validateRequest } from "../middleware/validateRequest.js";
import { notificationIdRules, notificationListRules } from "../validators/communityValidator.js";

const router = Router();

router.get("/", protect, notificationListRules, validateRequest, getNotifications);
router.patch("/read-all", protect, readAllNotifications);
router.patch("/:notificationId/read", protect, notificationIdRules, validateRequest, readNotification);

export default router;
