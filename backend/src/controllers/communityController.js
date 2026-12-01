import mongoose from "mongoose";
import Post from "../models/Post.js";
import Like from "../models/Like.js";
import {
  createBookmark, createComment, createLike, createReport, deleteComment, listBookmarks,
  listComments, listNotifications, listReports, markAllNotificationsRead,
  markNotificationRead, removeBookmark, removeLike, removeReportedComment,
  removeReportedPost, updateComment, updateReport,
} from "../services/communityService.js";
import { AppError } from "../middleware/appError.js";

export const validateLikeTarget = async (req, _res, next) => {
  if (!mongoose.isValidObjectId(req.params.postId)) return next(new AppError("Invalid post identifier", 400));
  next();
};

export const likePost = async (req, res) => res.json(await createLike(req.params.postId, req.user._id));
export const unlikePost = async (req, res) => res.json(await removeLike(req.params.postId, req.user._id));

const paginationOptions = (query) => ({ page: Number.parseInt(query.page || "1", 10), limit: Number.parseInt(query.limit || "10", 10) });

export const getComments = async (req, res) => res.json(await listComments(req.params.postId, paginationOptions(req.query)));
export const postComment = async (req, res) => {
  const comment = await createComment(req.params.postId, req.user._id, {
    content: req.body.content,
    parentCommentId: req.body.parentCommentId,
  });
  res.status(201).json({ comment });
};
export const patchComment = async (req, res) => res.json({ comment: await updateComment(req.params.commentId, req.user, req.body.content) });
export const removeComment = async (req, res) => {
  await deleteComment(req.params.commentId, req.user);
  res.json({ message: "Comment deleted" });
};

export const postBookmark = async (req, res) => res.json(await createBookmark(req.params.postId, req.user._id));
export const deleteBookmark = async (req, res) => res.json(await removeBookmark(req.params.postId, req.user._id));
export const getBookmarks = async (req, res) => res.json(await listBookmarks(req.user._id, paginationOptions(req.query)));

export const getNotifications = async (req, res) => {
  const unread = req.query.unread === undefined ? undefined : req.query.unread === "true";
  res.json(await listNotifications(req.user._id, { ...paginationOptions(req.query), unread }));
};
export const readNotification = async (req, res) => res.json({ notification: await markNotificationRead(req.params.notificationId, req.user._id) });
export const readAllNotifications = async (req, res) => res.json(await markAllNotificationsRead(req.user._id));

export const postReport = async (req, res) => res.status(201).json({
  report: await createReport(req.user, { targetType: req.body.targetType, targetId: req.body.targetId, reason: req.body.reason }),
});
export const getReports = async (req, res) => res.json(await listReports({ ...paginationOptions(req.query), status: req.query.status }));
export const patchReport = async (req, res) => res.json({ report: await updateReport(req.params.reportId, req.user._id, req.body.status) });

export const adminDeletePost = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.postId)) throw new AppError("Invalid post identifier", 400);
  await removeReportedPost(req.params.postId, req.user);
  res.json({ message: "Post removed" });
};
export const adminDeleteComment = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.commentId)) throw new AppError("Invalid comment identifier", 400);
  await removeReportedComment(req.params.commentId, req.user._id);
  res.json({ message: "Comment removed" });
};

export const getLikeSummary = async (req, res) => {
  const post = await Post.findOne({ _id: req.params.postId, status: "published" }).select("_id").lean();
  if (!post) throw new AppError("Post not found", 404);
  const liked = req.user ? Boolean(await Like.exists({ post: post._id, user: req.user._id })) : false;
  const likeCount = await Like.countDocuments({ post: post._id });
  res.json({ liked, likeCount });
};
