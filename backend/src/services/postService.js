import { randomBytes } from "node:crypto";
import Post from "../models/Post.js";
import User from "../models/User.js";
import Like from "../models/Like.js";
import Bookmark from "../models/Bookmark.js";
import Comment from "../models/Comment.js";
import Notification from "../models/Notification.js";
import Report from "../models/Report.js";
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
const pageResult = (posts, totalPosts, page, limit) => ({
  posts,
  currentPage: page,
  limit,
  totalPosts,
  totalPages: Math.ceil(totalPosts / limit),
});
const collectionResult = (key, items, totalItems, page, limit) => ({
  [key]: items,
  currentPage: page,
  limit,
  [`total${key[0].toUpperCase()}${key.slice(1)}`]: totalItems,
  totalPages: Math.ceil(totalItems / limit),
});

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
    category: fields.category ?? "general",
    author: author._id,
    tags: [...new Set(fields.tags ?? [])],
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

  return pageResult(posts, totalPosts, page, limit);
};

export const listMyPosts = async (userId, { page, limit, status }) => {
  const filter = { author: userId };
  if (status && status !== "all") filter.status = status;
  const [posts, totalPosts] = await Promise.all([
    Post.find(filter).sort({ updatedAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit)
      .populate(authorPopulation).select("-__v").lean(),
    Post.countDocuments(filter),
  ]);
  return pageResult(posts, totalPosts, page, limit);
};

export const listAuthorPosts = async (username, { page, limit }) => {
  const author = await User.findOne({ username: username.toLowerCase(), isActive: true }).select("_id").lean();
  if (!author) throw new AppError("User not found", 404);
  const filter = { author: author._id, status: "published" };
  const [posts, totalPosts] = await Promise.all([
    Post.find(filter).sort({ publishedAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit)
      .populate(authorPopulation).select("-__v").lean(),
    Post.countDocuments(filter),
  ]);
  return pageResult(posts, totalPosts, page, limit);
};

export const listFeed = async ({ page, limit, tag, category, author, q, sort }) => {
  const filter = { status: "published" };
  if (tag) filter.tags = tag.toLowerCase();
  if (category) filter.category = category.toLowerCase();
  if (author) {
    const account = await User.findOne({ username: author.toLowerCase(), isActive: true }).select("_id").lean();
    if (!account) return pageResult([], 0, page, limit);
    filter.author = account._id;
  }
  if (q) filter.$text = { $search: q };
  const sortOrder = {
    newest: { publishedAt: -1, _id: -1 },
    oldest: { publishedAt: 1, _id: 1 },
    updated: { updatedAt: -1, _id: -1 },
  };
  let posts;
  const [totalPosts] = await Promise.all([Post.countDocuments(filter)]);
  if (sort === "popular") {
    posts = await Post.aggregate([
      { $match: filter },
      { $lookup: { from: Like.collection.name, localField: "_id", foreignField: "post", as: "likes" } },
      { $addFields: { likeCount: { $size: "$likes" } } },
      { $sort: { likeCount: -1, publishedAt: -1, _id: -1 } },
      { $skip: (page - 1) * limit }, { $limit: limit },
      { $lookup: { from: User.collection.name, localField: "author", foreignField: "_id", as: "author" } },
      { $unwind: "$author" },
      { $project: {
        title: 1, slug: 1, content: 1, excerpt: 1, category: 1, tags: 1, status: 1,
        publishedAt: 1, createdAt: 1, updatedAt: 1, likeCount: 1,
        author: { _id: "$author._id", username: "$author.username", profilePictureUrl: "$author.profilePictureUrl" },
      } },
    ]);
  } else {
    posts = await Post.find(filter).sort(sortOrder[sort] || sortOrder.newest)
      .skip((page - 1) * limit).limit(limit).populate(authorPopulation).select("-__v").lean();
  }
  return pageResult(posts, totalPosts, page, limit);
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const searchContent = async ({ q, type, page, limit }) => {
  const mode = type || "all";
  const results = {};
  if (["all", "posts"].includes(mode)) {
    const filter = { status: "published", $text: { $search: q } };
    const [posts, totalPosts] = await Promise.all([
      Post.find(filter, { score: { $meta: "textScore" } }).sort({ score: { $meta: "textScore" }, publishedAt: -1 })
        .skip((page - 1) * limit).limit(limit).populate(authorPopulation).select("-__v").lean(),
      Post.countDocuments(filter),
    ]);
    results.posts = pageResult(posts, totalPosts, page, limit);
  }
  if (["all", "users"].includes(mode)) {
    const username = new RegExp(`^${escapeRegex(q)}`, "i");
    const filter = { username, isActive: true };
    const [users, totalUsers] = await Promise.all([
      User.find(filter).sort({ username: 1, _id: 1 }).skip((page - 1) * limit).limit(limit)
        .select("username bio profilePictureUrl -_id").lean(),
      User.countDocuments(filter),
    ]);
    results.users = collectionResult("users", users, totalUsers, page, limit);
  }
  if (["all", "tags"].includes(mode)) {
    const prefix = new RegExp(`^${escapeRegex(q.toLowerCase())}`);
    const tags = await Post.aggregate([
      { $match: { status: "published", tags: prefix } },
      { $unwind: "$tags" }, { $match: { tags: prefix } },
      { $group: { _id: "$tags" } }, { $sort: { _id: 1 } }, { $skip: (page - 1) * limit }, { $limit: limit },
    ]);
    const totalTags = await Post.aggregate([
      { $match: { status: "published", tags: prefix } }, { $unwind: "$tags" }, { $match: { tags: prefix } },
      { $group: { _id: "$tags" } }, { $count: "total" },
    ]);
    results.tags = collectionResult("tags", tags.map(({ _id }) => _id), totalTags[0]?.total || 0, page, limit);
  }
  return results;
};

export const getPostBySlug = async (slug, viewer) => {
  const post = await Post.findOne({ slug }).populate(authorPopulation);
  if (!post) throw new AppError("Post not found", 404);
  if (post.status === "published") return post;
  if (viewer && post.author && (String(post.author._id) === String(viewer._id) || isAdmin(viewer))) return post;
  throw new AppError("Post not found", 404);
};

export const getPostById = async (id, viewer) => {
  const post = await Post.findById(id).populate(authorPopulation);
  if (!post) throw new AppError("Post not found", 404);
  if (post.status === "published") return post;
  if (viewer && post.author && (String(post.author._id) === String(viewer._id) || isAdmin(viewer))) return post;
  throw new AppError("Post not found", 404);
};

export const updatePost = async (id, actor, fields) => {
  const post = await Post.findById(id);
  if (!post) throw new AppError("Post not found", 404);
  requireManagePermission(post, actor);

  const wasPublished = post.status === "published";
  for (const field of ["title", "content", "excerpt", "category", "tags", "status"]) {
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
  const commentIds = await Comment.find({ post: post._id }).distinct("_id");
  await Promise.all([
    Comment.deleteMany({ post: post._id }),
    Like.deleteMany({ post: post._id }),
    Bookmark.deleteMany({ post: post._id }),
    Notification.deleteMany({ post: post._id }),
    Report.updateMany({
      status: "pending",
      $or: [
        { targetType: "post", target: post._id },
        { targetType: "comment", target: { $in: commentIds } },
      ],
    }, {
      $set: {
        status: actor.role === "admin" ? "actioned" : "dismissed",
        reviewedBy: actor.role === "admin" ? actor._id : null,
        reviewedAt: new Date(),
      },
    }),
  ]);
  await post.deleteOne();
};
