import {
  createPost as createPostService,
  listPublishedPosts,
  listFeed,
  listMyPosts,
  listAuthorPosts,
  getPostBySlug,
  getPostById as getPostByIdService,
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

const paginationOptions = (query) => ({
  page: Number.parseInt(query.page || "1", 10),
  limit: Number.parseInt(query.limit || "10", 10),
});

export const listFeedPosts = async (req, res) => {
  const result = await listFeed({
    ...paginationOptions(req.query),
    tag: req.query.tag,
    category: req.query.category,
    author: req.query.author,
    q: req.query.q,
    sort: req.query.sort || "newest",
  });
  res.json(result);
};

export const listMine = async (req, res) => {
  const result = await listMyPosts(req.user._id, {
    ...paginationOptions(req.query),
    status: req.query.status || "all",
  });
  res.json(result);
};

export const listMyDrafts = async (req, res) => {
  const result = await listMyPosts(req.user._id, { ...paginationOptions(req.query), status: "draft" });
  res.json(result);
};

export const listAuthor = async (req, res) => {
  res.json(await listAuthorPosts(req.params.username, paginationOptions(req.query)));
};

export const getPost = async (req, res) => {
  const post = await getPostBySlug(req.params.slug, req.user);
  res.json({ post });
};

export const getPostById = async (req, res) => {
  const post = await getPostByIdService(req.params.id, req.user);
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
