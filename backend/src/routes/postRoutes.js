import { Router } from "express";
import { createPost, listFeedPosts, listMine, listMyDrafts, listAuthor, getPost, getPostById, updatePost, deletePost } from "../controllers/postController.js";
import { protect, optionalProtect } from "../middleware/authMiddleware.js";
import { validateRequest } from "../middleware/validateRequest.js";
import {
  createPostRules,
  updatePostRules,
  postIdRules,
  postSlugRules,
  feedRules,
  minePostRules,
  draftListRules,
  authorPostRules,
} from "../validators/postValidator.js";
import { getLikeSummary, validateLikeTarget, likePost, unlikePost } from "../controllers/communityController.js";

const router = Router();

router.post("/", protect, createPostRules, validateRequest, createPost);
router.get("/mine/drafts", protect, draftListRules, validateRequest, listMyDrafts);
router.get("/mine", protect, minePostRules, validateRequest, listMine);
router.get("/author/:username", authorPostRules, validateRequest, listAuthor);
router.get("/", feedRules, validateRequest, listFeedPosts);
router.get("/:postId/like", optionalProtect, validateLikeTarget, getLikeSummary);
router.post("/:postId/like", protect, validateLikeTarget, likePost);
router.delete("/:postId/like", protect, validateLikeTarget, unlikePost);
router.get("/id/:id", optionalProtect, postIdRules, validateRequest, getPostById);
router.get("/:slug", optionalProtect, postSlugRules, validateRequest, getPost);
router.patch("/:id", protect, postIdRules, updatePostRules, validateRequest, updatePost);
router.delete("/:id", protect, postIdRules, validateRequest, deletePost);

export default router;
