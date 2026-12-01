import { Router } from "express";
import { createPost, listPosts, getPost, updatePost, deletePost } from "../controllers/postController.js";
import { protect, optionalProtect } from "../middleware/authMiddleware.js";
import { validateRequest } from "../middleware/validateRequest.js";
import {
  createPostRules,
  updatePostRules,
  postIdRules,
  postSlugRules,
  postListRules,
} from "../validators/postValidator.js";

const router = Router();

router.post("/", protect, createPostRules, validateRequest, createPost);
router.get("/", postListRules, validateRequest, listPosts);
router.get("/:slug", optionalProtect, postSlugRules, validateRequest, getPost);
router.patch("/:id", protect, postIdRules, updatePostRules, validateRequest, updatePost);
router.delete("/:id", protect, postIdRules, validateRequest, deletePost);

export default router;
