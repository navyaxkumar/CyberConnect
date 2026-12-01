import api from "./api.js";

export const fetchPosts = async (params = {}) =>
  (await api.get("/posts", { params })).data;

export const fetchPost = async (slug) =>
  (await api.get(`/posts/${encodeURIComponent(slug)}`)).data.post;

export const fetchPostById = async (id) =>
  (await api.get(`/posts/id/${encodeURIComponent(id)}`)).data.post;

export const fetchMyPosts = async (params = {}) =>
  (await api.get("/posts/mine", { params })).data;

export const createPost = async (post) =>
  (await api.post("/posts", post)).data.post;

export const updatePost = async (id, updates) =>
  (await api.patch(`/posts/${encodeURIComponent(id)}`, updates)).data.post;

export const deletePost = async (id) =>
  (await api.delete(`/posts/${encodeURIComponent(id)}`)).data;

export const fetchLikeSummary = async (postId) =>
  (await api.get(`/posts/${encodeURIComponent(postId)}/like`)).data;

export const likePost = async (postId) =>
  (await api.post(`/posts/${encodeURIComponent(postId)}/like`)).data;

export const unlikePost = async (postId) =>
  (await api.delete(`/posts/${encodeURIComponent(postId)}/like`)).data;
