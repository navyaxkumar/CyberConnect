import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import request from "supertest";
import { startIsolatedMongo, stopIsolatedMongo } from "./mongoMemory.js";

process.env.JWT_SECRET ||= "test-only-secret-that-is-at-least-32-characters";
process.env.CLIENT_URL ||= "http://localhost:5173";

const { default: app } = await import("../src/app.js");
const { default: User } = await import("../src/models/User.js");
const { default: Post } = await import("../src/models/Post.js");
const { default: Like } = await import("../src/models/Like.js");
const { default: Bookmark } = await import("../src/models/Bookmark.js");
const { default: Comment } = await import("../src/models/Comment.js");
const { default: Notification } = await import("../src/models/Notification.js");
const { default: Report } = await import("../src/models/Report.js");
const { signToken, createCsrfToken } = await import("../src/utils/generateToken.js");
let mongo;

before(async () => {
  mongo = await startIsolatedMongo();
  await Promise.all([User.init(), Post.init(), Like.init(), Bookmark.init(), Comment.init(), Notification.init(), Report.init()]);
});
after(async () => {
  await stopIsolatedMongo(mongo);
});

const createActor = async (role = "user") => {
  const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  const user = await User.create({ username: `community_${suffix}`.slice(0, 30), email: `${suffix}@example.test`, password: "test-password-42", role });
  const csrf = createCsrfToken();
  return { user, csrf, token: signToken(String(user._id)) };
};

const callAs = (actor, method, path, body) => {
  const req = request(app)[method](path).set("Cookie", `token=${actor.token}; csrfToken=${actor.csrf}`);
  if (["post", "patch", "delete"].includes(method)) req.set("X-CSRF-Token", actor.csrf);
  return body === undefined ? req : req.send(body);
};

const createPost = async (actor, { title = "Community Article", status = "published", tags = ["web-security"], category = "web-security" } = {}) => {
  const response = await callAs(actor, "post", "/api/posts", { title, content: `Content for ${title}`, status, tags, category });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body.post;
};

test("feed filters tags, authors and search text with bounded pagination; author and draft lists respect visibility", async () => {
  const author = await createActor();
  const other = await createActor();
  const first = await createPost(author, { title: "Network Threat Hunting", tags: ["network-security"], category: "network-security" });
  await createPost(author, { title: "Browser Hardening", tags: ["web-security"] });
  const draft = await createPost(author, { title: "Private Draft", status: "draft" });

  const feed = await request(app).get(`/api/posts?tag=network-security&category=network-security&author=${author.user.username}&limit=1`);
  assert.equal(feed.status, 200);
  assert.equal(feed.body.posts.length, 1);
  assert.equal(feed.body.posts[0].slug, first.slug);
  assert.equal(feed.body.limit, 1);

  const authorPosts = await request(app).get(`/api/posts/author/${author.user.username}`);
  assert.equal(authorPosts.status, 200);
  assert.equal(authorPosts.body.totalPosts, 2);
  assert.equal(authorPosts.body.posts.some((post) => post.status === "draft"), false);

  const drafts = await callAs(author, "get", "/api/posts/mine/drafts");
  assert.equal(drafts.status, 200);
  assert.equal(drafts.body.posts.length, 1);
  assert.equal(drafts.body.posts[0].slug, draft.slug);
  assert.equal((await callAs(other, "get", "/api/posts/mine/drafts")).body.posts.length, 0);
  assert.equal((await request(app).get(`/api/posts/${draft.slug}`)).status, 404);
  assert.equal((await callAs(await createActor("admin"), "get", `/api/posts/${draft.slug}`)).status, 200);
  assert.equal((await callAs(other, "get", `/api/posts/id/${draft._id}`)).status, 404);
  assert.equal((await callAs(author, "get", `/api/posts/id/${draft._id}`)).status, 200);

  const search = await request(app).get("/api/search?q=network&type=posts");
  assert.equal(search.status, 200);
  assert.equal(search.body.posts.totalPosts, 1);
  const tagSearch = await request(app).get("/api/search?q=network&type=tags");
  assert.equal(tagSearch.body.tags.tags[0], "network-security");
});

test("popular sorting ranks posts by unique likes", async () => {
  const author = await createActor();
  const reader = await createActor();
  const low = await createPost(author, { title: "Less Popular" });
  const high = await createPost(author, { title: "More Popular" });
  await callAs(reader, "post", `/api/posts/${high._id}/like`);
  const feed = await request(app).get("/api/posts?sort=popular");
  assert.equal(feed.status, 200);
  assert.equal(feed.body.posts[0].slug, high.slug);
  assert.equal(feed.body.posts[0].likeCount, 1);
  assert.equal("email" in feed.body.posts[0].author, false);
  assert.equal("role" in feed.body.posts[0].author, false);
  assert.notEqual(feed.body.posts[0].slug, low.slug);
});

test("likes are idempotent, count correctly and notify the post author once", async () => {
  const author = await createActor();
  const reader = await createActor();
  const post = await createPost(author);

  const first = await callAs(reader, "post", `/api/posts/${post._id}/like`);
  const repeated = await callAs(reader, "post", `/api/posts/${post._id}/like`);
  assert.equal(first.status, 200);
  assert.deepEqual(first.body, { liked: true, likeCount: 1 });
  assert.deepEqual(repeated.body, first.body);
  assert.equal(await Like.countDocuments({ post: post._id }), 1);
  assert.equal(await Notification.countDocuments({ recipient: author.user._id, type: "post_liked" }), 1);

  const unlike = await callAs(reader, "delete", `/api/posts/${post._id}/like`);
  assert.deepEqual(unlike.body, { liked: false, likeCount: 0 });
});

test("comments support replies, reject cross-post parents and protect edits/deletes", async () => {
  const author = await createActor();
  const commenter = await createActor();
  const stranger = await createActor();
  const post = await createPost(author);
  const otherPost = await createPost(author, { title: "Different Community Article" });

  const root = await callAs(commenter, "post", `/api/posts/${post._id}/comments`, { content: "Root comment" });
  assert.equal(root.status, 201);
  const reply = await callAs(author, "post", `/api/posts/${post._id}/comments`, { content: "Reply", parentCommentId: root.body.comment._id });
  assert.equal(reply.status, 201);
  assert.equal(String(reply.body.comment.parent), root.body.comment._id);
  assert.equal((await callAs(stranger, "post", `/api/posts/${post._id}/comments`, { content: "Bad parent", parentCommentId: (await callAs(commenter, "post", `/api/posts/${otherPost._id}/comments`, { content: "Other" })).body.comment._id })).status, 404);

  const forbiddenEdit = await callAs(stranger, "patch", `/api/posts/${post._id}/comments/${root.body.comment._id}`, { content: "Takeover" });
  assert.equal(forbiddenEdit.status, 403);
  const forbiddenDelete = await callAs(stranger, "delete", `/api/posts/${post._id}/comments/${root.body.comment._id}`);
  assert.equal(forbiddenDelete.status, 403);
  const deleted = await callAs(commenter, "delete", `/api/posts/${post._id}/comments/${root.body.comment._id}`);
  assert.equal(deleted.status, 200);
  assert.equal((await request(app).get(`/api/posts/${post._id}/comments`)).body.comments.some((item) => item._id === root.body.comment._id), false);
  assert.ok(await Notification.exists({ recipient: author.user._id, type: "post_commented" }));
  assert.ok(await Notification.exists({ recipient: commenter.user._id, type: "comment_replied" }));
});

test("bookmarks are unique and private to their owner", async () => {
  const author = await createActor();
  const owner = await createActor();
  const stranger = await createActor();
  const post = await createPost(author);
  assert.equal((await callAs(owner, "post", `/api/bookmarks/${post._id}`)).status, 200);
  await callAs(owner, "post", `/api/bookmarks/${post._id}`);
  assert.equal(await Bookmark.countDocuments({ user: owner.user._id, post: post._id }), 1);
  const list = await callAs(owner, "get", "/api/bookmarks");
  assert.equal(list.body.bookmarks.length, 1);
  assert.equal((await callAs(stranger, "get", "/api/bookmarks")).body.bookmarks.length, 0);
  await callAs(author, "patch", `/api/posts/${post._id}`, { status: "draft" });
  const hidden = await callAs(owner, "get", "/api/bookmarks");
  assert.equal(hidden.body.bookmarks.length, 0);
  assert.equal(hidden.body.totalBookmarks, 0);
  assert.deepEqual((await callAs(owner, "delete", `/api/bookmarks/${post._id}`)).body, { bookmarked: false });
});

test("reports reject self-reporting and duplicate pending reports; admin moderation is role-protected", async () => {
  const author = await createActor();
  const reporter = await createActor();
  const regular = await createActor();
  const admin = await createActor("admin");
  const post = await createPost(author);

  const selfReport = await callAs(author, "post", "/api/reports", { targetType: "post", targetId: post._id, reason: "This is my content" });
  assert.equal(selfReport.status, 403);
  const body = { targetType: "post", targetId: post._id, reason: "Contains unsafe advice" };
  const report = await callAs(reporter, "post", "/api/reports", body);
  assert.equal(report.status, 201);
  assert.equal(report.body.report.status, "pending");
  assert.equal((await callAs(reporter, "post", "/api/reports", body)).status, 409);
  assert.equal((await callAs(regular, "get", "/api/admin/reports")).status, 403);

  const reports = await callAs(admin, "get", "/api/admin/reports?status=pending");
  assert.equal(reports.status, 200);
  assert.equal(reports.body.reports.length, 1);
  const reviewed = await callAs(admin, "patch", `/api/admin/reports/${report.body.report._id}`, { status: "reviewed" });
  assert.equal(reviewed.status, 200);
  assert.equal(reviewed.body.report.status, "reviewed");
  const pendingReport = await callAs(regular, "post", "/api/reports", { ...body, reason: "Please review this content" });
  assert.equal(pendingReport.status, 201);
  const removed = await callAs(admin, "delete", `/api/admin/posts/${post._id}`);
  assert.equal(removed.status, 200);
  assert.equal(await Post.exists({ _id: post._id }), null);
  assert.equal(await Like.countDocuments({ post: post._id }), 0);
  assert.equal(await Bookmark.countDocuments({ post: post._id }), 0);
  assert.equal(await Comment.countDocuments({ post: post._id }), 0);
  assert.equal((await Report.findById(pendingReport.body.report._id)).status, "actioned");
});

test("users can read and mark only their own notifications; report input is validated", async () => {
  const author = await createActor();
  const commenter = await createActor();
  const other = await createActor();
  const post = await createPost(author);
  await callAs(commenter, "post", `/api/posts/${post._id}/comments`, { content: "A comment" });
  const inbox = await callAs(author, "get", "/api/notifications?unread=true");
  assert.equal(inbox.status, 200);
  assert.equal(inbox.body.notifications.length, 1);
  const notificationId = inbox.body.notifications[0]._id;
  assert.equal((await callAs(other, "patch", `/api/notifications/${notificationId}/read`)).status, 404);
  assert.equal((await callAs(author, "patch", `/api/notifications/${notificationId}/read`)).status, 200);
  assert.equal((await callAs(author, "get", "/api/notifications?unread=true")).body.notifications.length, 0);
  await callAs(author, "patch", `/api/posts/${post._id}`, { status: "draft" });
  const hidden = await callAs(author, "get", "/api/notifications?unread=false");
  assert.equal(hidden.body.notifications.length, 0);
  assert.equal(hidden.body.totalNotifications, 0);
  const invalid = await callAs(commenter, "post", "/api/reports", { targetType: "post", targetId: "bad-id", reason: "bad" });
  assert.equal(invalid.status, 400);
});

test("admins can remove a reported comment and resolve its pending report", async () => {
  const author = await createActor();
  const commenter = await createActor();
  const reporter = await createActor();
  const admin = await createActor("admin");
  const post = await createPost(author);
  const comment = await callAs(commenter, "post", `/api/posts/${post._id}/comments`, { content: "Reported comment" });
  const report = await callAs(reporter, "post", "/api/reports", {
    targetType: "comment",
    targetId: comment.body.comment._id,
    reason: "This comment violates community rules",
  });
  assert.equal(report.status, 201);

  const removed = await callAs(admin, "delete", `/api/admin/comments/${comment.body.comment._id}`);
  assert.equal(removed.status, 200);
  const storedComment = await Comment.findById(comment.body.comment._id);
  assert.ok(storedComment.deletedAt);
  const storedReport = await Report.findById(report.body.report._id);
  assert.equal(storedReport.status, "actioned");
  assert.equal(String(storedReport.reviewedBy), String(admin.user._id));
});

test("feed, comment and bookmark endpoints validate bounded pagination and authentication", async () => {
  assert.equal((await request(app).get("/api/posts?limit=1000")).status, 400);
  assert.equal((await request(app).get("/api/search?q=x")).status, 400);
  assert.equal((await request(app).post("/api/bookmarks/000000000000000000000000")).status, 401);
});
