import { Router } from "express";
import { adminDeleteComment, adminDeletePost, getReports, patchReport } from "../controllers/communityController.js";
import { protect } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/rbacMiddleware.js";
import { validateRequest } from "../middleware/validateRequest.js";
import { commentObjectIdRules, reportListRules, reportUpdateRules, postObjectIdRules } from "../validators/communityValidator.js";

const router = Router();
router.use(protect, authorizeRoles("admin"));

router.get("/reports", reportListRules, validateRequest, getReports);
router.patch("/reports/:reportId", reportUpdateRules, validateRequest, patchReport);
router.delete("/posts/:postId", postObjectIdRules, validateRequest, adminDeletePost);
router.delete("/comments/:commentId", commentObjectIdRules, validateRequest, adminDeleteComment);

export default router;
