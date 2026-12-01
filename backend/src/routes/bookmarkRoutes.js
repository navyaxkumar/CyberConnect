import { Router } from "express";
import { deleteBookmark, getBookmarks, postBookmark } from "../controllers/communityController.js";
import { protect } from "../middleware/authMiddleware.js";
import { validateRequest } from "../middleware/validateRequest.js";
import { bookmarkListRules, postObjectIdRules } from "../validators/communityValidator.js";

const router = Router();

router.get("/", protect, bookmarkListRules, validateRequest, getBookmarks);
router.post("/:postId", protect, postObjectIdRules, validateRequest, postBookmark);
router.delete("/:postId", protect, postObjectIdRules, validateRequest, deleteBookmark);

export default router;
