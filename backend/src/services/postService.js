import { randomBytes } from "node:crypto";
import Post from "../models/Post.js";
import { AppError } from "../middleware/appError.js";

const authorPopulation = { path: "author", select: "username profilePictureUrl" };
const slugBase = (title) => {
  const base = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100)
    .replace(/-+$/g, "");
  return base || "post";
};

const generateSlug = (title) => `${slugBase(title)}-${randomBytes(4).toString("hex")}`;
const isDuplicateSlug = (error) => error.code === 11000;
const isOwner = (post, actor) => String(post.author) === String(actor._id);
const isAdmin = (actor) => actor.role === "admin";

const requireManagePermission = (post, actor) => {
  if (isOwner(post, actor) || isAdmin(actor)) return;
  if (post.status === "draft") throw new AppError("Post not found", 404);
  throw new AppError("You do not have permission to modify this post", 403);
};

export const createPost = async (author, fields) => {
  const postFields = {
    title: fields.title,
    content: fields.content,
    excerpt: fields.excerpt ?? "",
    author: author._id,
    tags: fields.tags ?? [],
    status: fields.status ?? "draft",
    publishedAt: fields.status === "published" ? new Date() : null,
  };

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const post = await Post.create({ ...postFields, slug: generateSlug(fields.title) });
      return post.populate(authorPopulation);
    } catch (error) {
      if (!isDuplicateSlug(error)) throw error;
    }
  }

  throw new AppError("Unable to generate a unique post slug", 409);
};

export const listPublishedPosts = async ({ page, limit }) => {
  const filter = { status: "published" };
  const [posts, totalPosts] = await Promise.all([
    Post.find(filter)
      .sort({ publishedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate(authorPopulation)
      .select("-__v")
      .lean(),
    Post.countDocuments(filter),
  ]);

  return {
    posts,
    currentPage: page,
    limit,
    totalPosts,
    totalPages: Math.ceil(totalPosts / limit),
  };
};

export const getPostBySlug = async (slug, viewer) => {
  const post = await Post.findOne({ slug }).populate(authorPopulation);
  if (!post) throw new AppError("Post not found", 404);
  if (post.status === "published") return post;
  if (viewer && post.author && String(post.author._id) === String(viewer._id)) return post;
  throw new AppError("Post not found", 404);
};

export const updatePost = async (id, actor, fields) => {
  const post = await Post.findById(id);
  if (!post) throw new AppError("Post not found", 404);
  requireManagePermission(post, actor);

  const wasPublished = post.status === "published";
  for (const field of ["title", "content", "excerpt", "tags", "status"]) {
    if (!Object.hasOwn(fields, field)) continue;
    post[field] = field === "tags" ? [...new Set(fields[field])] : fields[field];
  }

  if (Object.hasOwn(fields, "title")) post.slug = generateSlug(post.title);
  if (post.status === "draft") post.publishedAt = null;
  else if (!wasPublished || !post.publishedAt) post.publishedAt = new Date();

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await post.save();
      return post.populate(authorPopulation);
    } catch (error) {
      if (!isDuplicateSlug(error) || !Object.hasOwn(fields, "title")) throw error;
      post.slug = generateSlug(post.title);
    }
  }

  throw new AppError("Unable to generate a unique post slug", 409);
};

export const deletePost = async (id, actor) => {
  const post = await Post.findById(id);
  if (!post) throw new AppError("Post not found", 404);
  requireManagePermission(post, actor);
  await post.deleteOne();
};
