import "dotenv/config";
import test, { before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import request from "supertest";

process.env.JWT_SECRET ||= "test-only-secret-that-is-at-least-32-characters";
process.env.CLIENT_URL ||= "http://localhost:5173";

const { default: app } = await import("../src/app.js");
const { default: User } = await import("../src/models/User.js");
const { default: Post } = await import("../src/models/Post.js");
const { signToken, createCsrfToken } = await import("../src/utils/generateToken.js");
const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
const integration = { skip: !mongoUri && "Set MONGO_URI to run MongoDB-backed post tests" };
const actorIds = new Set();

before(async () => {
  if (mongoUri) await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
});
afterEach(async () => {
  if (mongoose.connection.readyState && actorIds.size) {
    const ids = [...actorIds];
    await Post.deleteMany({ author: { $in: ids } });
    await User.deleteMany({ _id: { $in: ids } });
    actorIds.clear();
  }
});
after(async () => {
  if (mongoose.connection.readyState) await mongoose.disconnect();
});

const createActor = async (role = "user") => {
  const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const user = await User.create({
    username: `post_${suffix}`.slice(0, 30),
    email: `${suffix}@example.test`,
    password: "test-password-42",
    role,
  });
  actorIds.add(String(user._id));
  return { id: String(user._id), token: signToken(String(user._id)), csrf: createCsrfToken(), role };
};

const callAs = (actor, method, path) => {
  const req = request(app)[method](path)
    .set("Cookie", `token=${actor.token}; csrfToken=${actor.csrf}`);
  if (["post", "patch", "delete"].includes(method)) req.set("X-CSRF-Token", actor.csrf);
  return req;
};

const createPost = async (actor, fields = {}) => {
  const response = await callAs(actor, "post", "/api/posts").send({
    title: "A Secure Article",
    content: "# Markdown\n\nArticle body.",
    ...fields,
  });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body.post;
};

test("creates a published post with a generated slug and authenticated author", integration, async () => {
  const actor = await createActor();
  const response = await callAs(actor, "post", "/api/posts").send({
    title: "Secure Article",
    content: "# Hello",
    excerpt: "A short summary",
    tags: ["Security", "web-apps"],
    status: "published",
  });
  assert.equal(response.status, 201);
  assert.match(response.body.post.slug, /^secure-article-[a-f0-9]{8}$/);
  assert.equal(String(response.body.post.author._id), actor.id);
  assert.equal(response.body.post.status, "published");
  assert.ok(response.body.post.publishedAt);
  assert.deepEqual(response.body.post.tags, ["security", "web-apps"]);
});

test("creates drafts with no publishedAt and keeps them out of public listings", integration, async () => {
  const actor = await createActor();
  const draft = await createPost(actor, { status: "draft" });
  assert.equal(draft.publishedAt, null);
  const list = await request(app).get("/api/posts");
  assert.equal(list.status, 200);
  assert.equal(list.body.posts.some((post) => post.slug === draft.slug), false);
  const ownDraft = await callAs(actor, "get", `/api/posts/${draft.slug}`);
  assert.equal(ownDraft.status, 200);
});

test("publishing a draft sets publishedAt and moving it back to draft clears it", integration, async () => {
  const actor = await createActor();
  const draft = await createPost(actor);
  const published = await callAs(actor, "patch", `/api/posts/${draft._id}`).send({ status: "published" });
  assert.equal(published.status, 200);
  assert.equal(published.body.post.status, "published");
  const publishedAt = published.body.post.publishedAt;
  assert.ok(publishedAt);

  const reverted = await callAs(actor, "patch", `/api/posts/${draft._id}`).send({ status: "draft" });
  assert.equal(reverted.status, 200);
  assert.equal(reverted.body.post.status, "draft");
  assert.equal(reverted.body.post.publishedAt, null);
});

test("public listing and slug lookup return published posts", integration, async () => {
  const actor = await createActor();
  const published = await createPost(actor, { status: "published" });
  const list = await request(app).get("/api/posts");
  assert.equal(list.status, 200);
  assert.ok(list.body.posts.some((post) => post.slug === published.slug));
  const detail = await request(app).get(`/api/posts/${published.slug}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.post.slug, published.slug);
});

test("listing paginates newest published posts and reports totals", integration, async () => {
  const actor = await createActor();
  const baseline = await Post.countDocuments({ status: "published" });
  const created = [];
  for (let i = 0; i < 3; i += 1) {
    created.push(await createPost(actor, { title: `Pagination Article ${i}`, status: "published" }));
  }
  const response = await request(app).get("/api/posts?page=2&limit=2");
  assert.equal(response.status, 200);
  assert.equal(response.body.currentPage, 2);
  assert.equal(response.body.limit, 2);
  assert.equal(response.body.totalPosts, baseline + 3);
  assert.equal(response.body.totalPages, Math.ceil((baseline + 3) / 2));
  assert.equal(response.body.posts.length, 2);
  assert.ok(new Date(response.body.posts[0].publishedAt) >= new Date(response.body.posts[1].publishedAt));
  assert.ok(created.length === 3);
});

test("updates the author's own post", integration, async () => {
  const actor = await createActor();
  const post = await createPost(actor);
  const response = await callAs(actor, "patch", `/api/posts/${post._id}`).send({ title: "Updated Article", content: "Updated Markdown" });
  assert.equal(response.status, 200);
  assert.equal(response.body.post.title, "Updated Article");
  assert.equal(response.body.post.content, "Updated Markdown");
  assert.match(response.body.post.slug, /^updated-article-[a-f0-9]{8}$/);
});

test("another user cannot update a published post", integration, async () => {
  const author = await createActor();
  const stranger = await createActor();
  const post = await createPost(author, { status: "published" });
  const response = await callAs(stranger, "patch", `/api/posts/${post._id}`).send({ title: "Stolen" });
  assert.equal(response.status, 403);
});

test("unauthorized deletion of a published post is forbidden", integration, async () => {
  const author = await createActor();
  const stranger = await createActor();
  const post = await createPost(author, { status: "published" });
  const response = await callAs(stranger, "delete", `/api/posts/${post._id}`);
  assert.equal(response.status, 403);
  assert.equal(await Post.exists({ _id: post._id }), true);
});

test("creation and update reject client supplied author ownership", integration, async () => {
  const author = await createActor();
  const other = await createActor();
  const created = await callAs(author, "post", "/api/posts").send({
    title: "Secure Article", content: "Body", author: other.id,
  });
  assert.equal(created.status, 400);
  const post = await createPost(author);
  const updated = await callAs(author, "patch", `/api/posts/${post._id}`).send({ author: other.id });
  assert.equal(updated.status, 400);
  assert.equal(String((await Post.findById(post._id)).author), author.id);
});

test("drafts are hidden from other users and anonymous visitors", integration, async () => {
  const author = await createActor();
  const stranger = await createActor();
  const draft = await createPost(author);
  assert.equal((await request(app).get(`/api/posts/${draft.slug}`)).status, 404);
  assert.equal((await callAs(stranger, "get", `/api/posts/${draft.slug}`)).status, 404);
  assert.equal((await callAs(stranger, "patch", `/api/posts/${draft._id}`).send({ title: "Guess" })).status, 404);
  assert.equal((await callAs(stranger, "delete", `/api/posts/${draft._id}`)).status, 404);
});

test("administrators may manage another user's post", integration, async () => {
  const author = await createActor();
  const admin = await createActor("admin");
  const draft = await createPost(author);
  const updated = await callAs(admin, "patch", `/api/posts/${draft._id}`).send({ title: "Admin Edit" });
  assert.equal(updated.status, 200);
  const deleted = await callAs(admin, "delete", `/api/posts/${draft._id}`);
  assert.equal(deleted.status, 200);
  assert.equal(await Post.exists({ _id: draft._id }), null);
});

test("invalid post input returns validation errors", integration, async () => {
  const actor = await createActor();
  const invalidPost = await callAs(actor, "post", "/api/posts").send({ title: "x", content: "" });
  assert.equal(invalidPost.status, 400);
});

test("invalid pagination and slug values are rejected before database access", async () => {
  const invalidPage = await request(app).get("/api/posts?page=0&limit=101");
  assert.equal(invalidPage.status, 400);
  const invalidSlug = await request(app).get("/api/posts/not-a-valid-slug");
  assert.equal(invalidSlug.status, 400);
});

test("post creation requires authentication", async () => {
  const unauthenticated = await request(app).post("/api/posts").send({ title: "A title", content: "Content" });
  assert.equal(unauthenticated.status, 401);
});

test("missing posts return 404", integration, async () => {
  const actor = await createActor();
  const missingId = new mongoose.Types.ObjectId().toString();
  assert.equal((await callAs(actor, "patch", `/api/posts/${missingId}`).send({ title: "Missing" })).status, 404);
  assert.equal((await callAs(actor, "delete", `/api/posts/${missingId}`)).status, 404);
  assert.equal((await request(app).get("/api/posts/missing-post-abcdef12")).status, 404);
});
