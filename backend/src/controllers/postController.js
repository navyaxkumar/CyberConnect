import {
  createPost as createPostService,
  listPublishedPosts,
  getPostBySlug,
  updatePost as updatePostService,
  deletePost as deletePostService,
} from "../services/postService.js";

export const createPost = async (req, res) => {
  const post = await createPostService(req.user, req.body);
  res.status(201).json({ post });
};

export const listPosts = async (req, res) => {
  const page = Number.parseInt(req.query.page || "1", 10);
  const limit = Number.parseInt(req.query.limit || "10", 10);
  const result = await listPublishedPosts({ page, limit });
  res.json(result);
};

export const getPost = async (req, res) => {
  const post = await getPostBySlug(req.params.slug, req.user);
  res.json({ post });
};

export const updatePost = async (req, res) => {
  const post = await updatePostService(req.params.id, req.user, req.body);
  res.json({ post });
};

export const deletePost = async (req, res) => {
  await deletePostService(req.params.id, req.user);
  res.json({ message: "Post deleted" });
};
