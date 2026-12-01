import mongoose from "mongoose";
import Bookmark from "../models/Bookmark.js";
import Comment from "../models/Comment.js";
import Like from "../models/Like.js";
import Notification from "../models/Notification.js";
import Post from "../models/Post.js";
import Report from "../models/Report.js";
import { deletePost } from "./postService.js";
import { AppError } from "../middleware/appError.js";

const requirePublishedPost = async (postId) => {
  const post = await Post.findOne({ _id: postId, status: "published" }).select("_id author title slug").lean();
  if (!post) throw new AppError("Post not found", 404);
  return post;
};

const notify = async ({ recipient, actor, type, post, comment }) => {
  if (String(recipient) === String(actor)) return null;
  return Notification.create({ recipient, actor, type, post, comment: comment || null });
};

export const createLike = async (postId, actorId) => {
  const post = await requirePublishedPost(postId);
  let created = false;
  try {
    const result = await Like.updateOne({ post: post._id, user: actorId }, { $setOnInsert: { post: post._id, user: actorId } }, { upsert: true });
    created = result.upsertedCount > 0;
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  if (created) await notify({ recipient: post.author, actor: actorId, type: "post_liked", post: post._id });
  const likeCount = await Like.countDocuments({ post: post._id });
  return { liked: true, likeCount };
};

export const removeLike = async (postId, actorId) => {
  const post = await requirePublishedPost(postId);
  await Like.deleteOne({ post: post._id, user: actorId });
  return { liked: false, likeCount: await Like.countDocuments({ post: post._id }) };
};

export const createComment = async (postId, actorId, { content, parentCommentId }) => {
  const post = await requirePublishedPost(postId);
  let parent = null;
  if (parentCommentId) {
    parent = await Comment.findOne({ _id: parentCommentId, post: post._id, deletedAt: null }).select("_id author").lean();
    if (!parent) throw new AppError("Parent comment not found", 404);
  }
  const comment = await Comment.create({ post: post._id, author: actorId, parent: parent?._id || null, content });
  await notify({
    recipient: parent?.author || post.author,
    actor: actorId,
    type: parent ? "comment_replied" : "post_commented",
    post: post._id,
    comment: comment._id,
  });
  return comment.populate({ path: "author", select: "username profilePictureUrl" });
};

export const listComments = async (postId, { page, limit }) => {
  await requirePublishedPost(postId);
  const filter = { post: postId, deletedAt: null };
  const [comments, totalItems] = await Promise.all([
    Comment.find(filter).sort({ createdAt: 1, _id: 1 }).skip((page - 1) * limit).limit(limit)
      .populate({ path: "author", select: "username profilePictureUrl" }).select("-__v").lean(),
    Comment.countDocuments(filter),
  ]);
  return { comments, currentPage: page, limit, totalComments: totalItems, totalPages: Math.ceil(totalItems / limit) };
};

const canManageComment = (comment, post, actor) =>
  String(comment.author) === String(actor._id) || String(post.author) === String(actor._id) || actor.role === "admin";
const canEditComment = (comment, actor) => String(comment.author) === String(actor._id) || actor.role === "admin";

export const updateComment = async (commentId, actor, content) => {
  const comment = await Comment.findOne({ _id: commentId, deletedAt: null });
  if (!comment) throw new AppError("Comment not found", 404);
  const post = await Post.findById(comment.post).select("author status").lean();
  if (!post || post.status !== "published") throw new AppError("Comment not found", 404);
  if (!canEditComment(comment, actor)) throw new AppError("You do not have permission to modify this comment", 403);
  comment.content = content;
  await comment.save();
  return comment.populate({ path: "author", select: "username profilePictureUrl" });
};

export const deleteComment = async (commentId, actor) => {
  const comment = await Comment.findOne({ _id: commentId, deletedAt: null });
  if (!comment) throw new AppError("Comment not found", 404);
  const post = await Post.findById(comment.post).select("author status").lean();
  if (!post || post.status !== "published") throw new AppError("Comment not found", 404);
  if (!canManageComment(comment, post, actor)) throw new AppError("You do not have permission to delete this comment", 403);
  comment.content = "[deleted]";
  comment.deletedAt = new Date();
  await comment.save();
};

export const createBookmark = async (postId, actorId) => {
  const post = await requirePublishedPost(postId);
  try {
    await Bookmark.updateOne({ post: post._id, user: actorId }, { $setOnInsert: { post: post._id, user: actorId } }, { upsert: true });
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  return { bookmarked: true };
};

export const removeBookmark = async (postId, actorId) => {
  await Bookmark.deleteOne({ post: postId, user: actorId });
  return { bookmarked: false };
};

export const listBookmarks = async (userId, { page, limit }) => {
  const matchVisiblePost = [
    { $match: { user: new mongoose.Types.ObjectId(String(userId)) } },
    { $lookup: { from: Post.collection.name, localField: "post", foreignField: "_id", as: "post" } },
    { $unwind: "$post" },
    { $match: { "post.status": "published" } },
  ];
  const [rows, count] = await Promise.all([
    Bookmark.aggregate([
      ...matchVisiblePost,
      { $sort: { createdAt: -1, _id: -1 } },
      { $skip: (page - 1) * limit }, { $limit: limit },
      { $project: {
        user: 1, createdAt: 1, updatedAt: 1,
        post: { _id: 1, title: 1, slug: 1, excerpt: 1, category: 1, tags: 1, status: 1, publishedAt: 1, author: 1 },
      } },
    ]),
    Bookmark.aggregate([...matchVisiblePost, { $count: "total" }]),
  ]);
  const bookmarks = await Bookmark.populate(rows, { path: "post.author", select: "username profilePictureUrl" });
  const total = count[0]?.total || 0;
  return { bookmarks, currentPage: page, limit, totalBookmarks: total, totalPages: Math.ceil(total / limit) };
};

export const listNotifications = async (recipient, { page, limit, unread }) => {
  const filter = { recipient: new mongoose.Types.ObjectId(String(recipient)) };
  if (unread !== undefined) filter.readAt = unread ? null : { $ne: null };
  const matchVisiblePost = [
    { $match: filter },
    { $lookup: { from: Post.collection.name, localField: "post", foreignField: "_id", as: "post" } },
    { $unwind: "$post" },
    { $match: { "post.status": "published" } },
  ];
  const [rows, count] = await Promise.all([
    Notification.aggregate([
      ...matchVisiblePost,
      { $sort: { createdAt: -1, _id: -1 } },
      { $skip: (page - 1) * limit }, { $limit: limit },
      { $project: {
        recipient: 1, actor: 1, type: 1, comment: 1, readAt: 1, createdAt: 1, updatedAt: 1,
        post: { _id: 1, title: 1, slug: 1, status: 1 },
      } },
    ]),
    Notification.aggregate([...matchVisiblePost, { $count: "total" }]),
  ]);
  const notifications = await Notification.populate(rows, [
    { path: "actor", select: "username profilePictureUrl" },
    { path: "comment", select: "content deletedAt" },
  ]);
  const total = count[0]?.total || 0;
  return { notifications, currentPage: page, limit, totalNotifications: total, totalPages: Math.ceil(total / limit) };
};

export const markNotificationRead = async (notificationId, recipient) => {
  const notification = await Notification.findOneAndUpdate({ _id: notificationId, recipient }, { $set: { readAt: new Date() } }, { returnDocument: "after" })
    .populate({ path: "actor", select: "username profilePictureUrl" }).populate({ path: "post", select: "title slug status" });
  if (!notification) throw new AppError("Notification not found", 404);
  return notification;
};

export const markAllNotificationsRead = async (recipient) => {
  const result = await Notification.updateMany({ recipient, readAt: null }, { $set: { readAt: new Date() } });
  return { updatedCount: result.modifiedCount };
};

const loadReportTarget = async (targetType, targetId) => {
  if (targetType === "post") {
    const post = await Post.findOne({ _id: targetId, status: "published" }).select("_id author title").lean();
    if (!post) throw new AppError("Report target not found", 404);
    return { id: post._id, owner: post.author, postId: post._id };
  }
  const comment = await Comment.findOne({ _id: targetId, deletedAt: null }).select("_id author post").lean();
  if (!comment) throw new AppError("Report target not found", 404);
  const post = await requirePublishedPost(comment.post);
  return { id: comment._id, owner: comment.author, postId: post._id };
};

export const createReport = async (reporter, { targetType, targetId, reason }) => {
  const target = await loadReportTarget(targetType, targetId);
  if (String(target.owner) === String(reporter._id)) throw new AppError("You cannot report your own content", 403);
  try {
    return await Report.create({ targetType, target: target.id, reporter: reporter._id, reason });
  } catch (error) {
    if (error.code === 11000) throw new AppError("You already have a pending report for this content", 409);
    throw error;
  }
};

export const listReports = async ({ page, limit, status }) => {
  const filter = status ? { status } : {};
  const [reports, total] = await Promise.all([
    Report.find(filter).sort({ createdAt: 1, _id: 1 }).skip((page - 1) * limit).limit(limit)
      .populate({ path: "reporter", select: "username" }).populate({ path: "reviewedBy", select: "username" }).lean(),
    Report.countDocuments(filter),
  ]);
  const reportsWithTargets = await Promise.all(reports.map(async (report) => {
    const Model = report.targetType === "post" ? Post : Comment;
    const target = await Model.findById(report.target).select(report.targetType === "post" ? "title slug status" : "content post deletedAt").lean();
    return { ...report, targetData: target };
  }));
  return { reports: reportsWithTargets, currentPage: page, limit, totalReports: total, totalPages: Math.ceil(total / limit) };
};

export const updateReport = async (reportId, adminId, status) => {
  const report = await Report.findByIdAndUpdate(reportId, { $set: { status, reviewedBy: adminId, reviewedAt: new Date() } }, { returnDocument: "after", runValidators: true })
    .populate({ path: "reporter", select: "username" }).populate({ path: "reviewedBy", select: "username" });
  if (!report) throw new AppError("Report not found", 404);
  return report;
};

export const removeReportedPost = async (postId, admin) => {
  await deletePost(postId, admin);
};

export const removeReportedComment = async (commentId, adminId) => {
  const comment = await Comment.findById(commentId);
  if (!comment) throw new AppError("Comment not found", 404);
  comment.content = "[deleted]";
  comment.deletedAt = new Date();
  await comment.save();
  await Report.updateMany({ targetType: "comment", target: comment._id, status: "pending" }, {
    $set: { status: "actioned", reviewedBy: adminId, reviewedAt: new Date() },
  });
};

