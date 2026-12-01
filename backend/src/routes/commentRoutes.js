import { Router } from "express";
import { getComments, postComment, patchComment, removeComment } from "../controllers/communityController.js";
import { protect } from "../middleware/authMiddleware.js";
import { validateRequest } from "../middleware/validateRequest.js";
import { commentListRules, commentObjectIdRules, createCommentRules, updateCommentRules } from "../validators/communityValidator.js";

const router = Router({ mergeParams: true });

router.get("/", commentListRules, validateRequest, getComments);
router.post("/", protect, createCommentRules, validateRequest, postComment);
router.patch("/:commentId", protect, updateCommentRules, validateRequest, patchComment);
router.delete("/:commentId", protect, commentObjectIdRules, validateRequest, removeComment);

export default router;
