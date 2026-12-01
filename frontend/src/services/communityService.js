import api from "./api.js";

export const fetchComments = async (postId, params = {}) =>
  (await api.get(`/posts/${encodeURIComponent(postId)}/comments`, { params })).data;

export const createComment = async (postId, payload) =>
  (await api.post(`/posts/${encodeURIComponent(postId)}/comments`, payload)).data.comment;

export const updateComment = async (postId, commentId, content) =>
  (await api.patch(
    `/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}`,
    { content },
  )).data.comment;

export const deleteComment = async (postId, commentId) =>
  (await api.delete(
    `/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}`,
  )).data;

export const fetchBookmarks = async (params = {}) =>
  (await api.get("/bookmarks", { params })).data;

export const addBookmark = async (postId) =>
  (await api.post(`/bookmarks/${encodeURIComponent(postId)}`)).data;

export const removeBookmark = async (postId) =>
  (await api.delete(`/bookmarks/${encodeURIComponent(postId)}`)).data;

export const fetchNotifications = async (params = {}) =>
  (await api.get("/notifications", { params })).data;

export const markNotificationRead = async (notificationId) =>
  (await api.patch(`/notifications/${encodeURIComponent(notificationId)}/read`)).data.notification;

export const markAllNotificationsRead = async () =>
  (await api.patch("/notifications/read-all")).data;

export const searchContent = async (params = {}) =>
  (await api.get("/search", { params })).data;

export const submitReport = async (payload) =>
  (await api.post("/reports", payload)).data.report;

export const fetchAdminReports = async (params = {}) =>
  (await api.get("/admin/reports", { params })).data;

export const updateAdminReport = async (reportId, status) =>
  (await api.patch(`/admin/reports/${encodeURIComponent(reportId)}`, { status })).data.report;

export const adminDeletePost = async (postId) =>
  (await api.delete(`/admin/posts/${encodeURIComponent(postId)}`)).data;

export const adminDeleteComment = async (commentId) =>
  (await api.delete(`/admin/comments/${encodeURIComponent(commentId)}`)).data;
