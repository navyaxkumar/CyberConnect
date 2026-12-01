# CyberConnect Community Backend API

This document describes the community and content endpoints mounted by `backend/src/app.js`. It is the integration contract for the frontend and QA team. Examples use `/api` as the base path and illustrative IDs. This documents current behavior, not a future proposal.

## Shared request rules

- Send and receive JSON. Authenticated routes use the existing HTTP-only `token` cookie; never send a user ID or role as authority.
- Every authenticated state-changing request requires the signed CSRF value from `GET /api/auth/csrf` in `X-CSRF-Token`. Registration and login retain their existing exemptions.
- Validation failures use HTTP `400` and `{ "message": "Validation failed", "errors": [{ "field": "...", "message": "..." }] }`.
- Other errors use `{ "message": "..." }`. Common statuses are `400` invalid input, `401` unauthenticated, `403` forbidden/invalid CSRF, `404` absent or intentionally hidden resource, `409` conflict, `429` rate limited, and `500` unexpected failure.
- Paginated endpoints default to `page=1&limit=10`, with a maximum `limit=50` (some post endpoints enforce the same ceiling). Responses include `currentPage`, `limit`, a total count, and `totalPages`. Empty results return an empty array and zero totals.
- Post/comment content is stored as untrusted Markdown/text. The API does not render or sanitize Markdown; clients must render with raw HTML disabled or sanitize rendered HTML.

## Posts and feed

### `POST /api/posts` — create a post

Authentication: required. Body requires `title` (3–160 chars) and non-empty `content` (up to 100,000 chars); optional `excerpt` (max 500), `category` (slug-like, max 40), `tags` (up to 10 slug-like values, max 30 each), and `status` (`draft` or `published`, default `draft`). Unknown/protected fields are rejected. Author is taken from the authenticated session. Returns `201 { "post": { ... } }`, with generated unique slug and populated public author fields. Draft `publishedAt` is null.

### `GET /api/posts` — public feed

Authentication: optional/not required. Query: `page`, `limit` (max 50), `tag`, `category`, `author` (username), `q` (2–100 chars), `sort` (`newest` default, `oldest`, `updated`, `popular`). Only published posts are returned. `popular` ranks by unique like count then publication time. Response: `{ "posts": [...], "currentPage": 1, "limit": 10, "totalPosts": 0, "totalPages": 0 }`.

### `GET /api/posts/author/:username`

Public. Query: `page`, `limit`. Returns only that active author's published posts, in the standard post page response. Missing/inactive author returns `404`.

### `GET /api/posts/mine` and `GET /api/posts/mine/drafts`

Authentication required. `/mine` accepts `page`, `limit`, and `status=all|draft|published` (default `all`); `/mine/drafts` accepts `page`, `limit`. Only the authenticated user's posts are listed. Response uses the standard `{ posts, currentPage, limit, totalPosts, totalPages }` shape.

### `GET /api/posts/:slug` and `GET /api/posts/id/:id`

Public published reads; optional authentication permits the author or admin to read a draft. Other viewers receive `404` for a draft. Slug and ID are validated. Success: `{ "post": { ... } }`.

### `PATCH /api/posts/:id` — update, save draft, or publish

Authentication required. Author or admin only. Body may contain one or more of `title`, `content`, `excerpt`, `category`, `tags`, `status`; unsupported fields are rejected. Setting status to `draft` clears `publishedAt`; transitioning to `published` sets it. A title change generates a new slug. Success: `{ "post": { ... } }`.

### `DELETE /api/posts/:id`

Authentication required. Author or admin only. Success: `{ "message": "Post removed" }`. Related comments, likes, bookmarks, and notifications are removed; pending reports for affected items are closed as actioned for admin deletion or dismissed for author deletion.

## Search

### `GET /api/search`

Public. Required query `q` (2–100 chars); optional `type=all|posts|users|tags` (default `all`), `page`, and `limit` (max 50). Post search covers indexed title, excerpt, content, and tags and returns only published posts. User search is active usernames by prefix and returns only username, bio, and profile picture. Tag search returns distinct tags on published posts by prefix. Response contains the selected resource groups, each paginated; `all` returns `posts`, `users`, and `tags` groups. Empty matches produce empty arrays and zero totals.

## Likes

### `GET /api/posts/:postId/like`

Public; authentication is optional. Returns `{ "liked": false, "likeCount": 0 }`; for an authenticated user `liked` reflects their own interaction.

### `POST /api/posts/:postId/like` / `DELETE /api/posts/:postId/like`

Authentication required. No request body. Both are idempotent. Success returns `{ "liked": true|false, "likeCount": n }`. A unique `(post,user)` index prevents duplicate records under concurrent requests. Like notifications are emitted only when a new like is created and not for self-likes.

## Comments and replies

Mounted at `/api/posts/:postId/comments`. Comment documents have `post`, `author`, nullable `parent`, `content`, `deletedAt`, and timestamps. Replies are comments whose `parent` points to another comment on the same post; they are returned in the same paginated collection, not nested automatically.

- `GET /api/posts/:postId/comments?page=&limit=`: public, returns `{ comments, currentPage, limit, totalComments, totalPages }`.
- `POST /api/posts/:postId/comments`: authenticated. Body `{ "content": "...", "parentCommentId": "..." }`; parent is optional/null, content is 1–5000 chars. Returns `201 { "comment": { ... } }`.
- `PATCH /api/posts/:postId/comments/:commentId`: authenticated comment author or admin. Body must contain only `{ "content": "..." }`. Returns `{ "comment": { ... } }`.
- `DELETE /api/posts/:postId/comments/:commentId`: authenticated comment author, post author, or admin. Returns `{ "message": "Comment deleted" }`.

Deletion is soft: content becomes `[deleted]` and `deletedAt` is set, preserving parent references. Deleted comments are excluded from the list and cannot be used as a new reply parent. Replies are not cascaded. Post author may delete another user's comment but cannot edit it unless also admin. New comments/replies notify the post/comment author, except self-notifications.

## Bookmarks

- `GET /api/bookmarks?page=&limit=`: authenticated; returns only the caller's bookmarks for currently published posts as `{ bookmarks, currentPage, limit, totalBookmarks, totalPages }`.
- `POST /api/bookmarks/:postId`: authenticated; success `{ "bookmarked": true }`.
- `DELETE /api/bookmarks/:postId`: authenticated; success `{ "bookmarked": false }`.

Only published posts may be newly bookmarked. A unique `(post,user)` index prevents duplicates. Bookmark lookup is scoped to the session owner; bookmarks are private. Posts no longer published are omitted from bookmark listing.

## Notifications

Notifications are API-polled/in-app records, not real-time push. Events currently generated: `post_liked`, `post_commented`, `comment_replied`; self-notifications are suppressed.

- `GET /api/notifications?page=&limit=&unread=true|false`: authenticated; returns `{ notifications, currentPage, limit, totalNotifications, totalPages }`, scoped to recipient and currently published posts.
- `PATCH /api/notifications/:notificationId/read`: authenticated owner only; returns `{ "notification": { ... } }`.
- `PATCH /api/notifications/read-all`: authenticated; returns `{ "updatedCount": n }`.

There is no separate unread-count endpoint in this implementation. `unread=true` provides the unread subset and its count in `totalNotifications`.

## Reporting and moderation

### `POST /api/reports`

Authentication required; rate limit is five submissions per user per 15 minutes. Body `{ "targetType": "post"|"comment", "targetId": "...", "reason": "..." }`, reason 5–1000 chars. Targets must be existing published content; self-reporting is rejected. A unique partial index allows at most one pending report per user/target. Returns `201 { "report": { ... } }`; duplicate pending report returns `409`.

### Admin-only routes

All `/api/admin` routes require an authenticated account with server-side `admin` role.

- `GET /api/admin/reports?page=&limit=&status=pending|reviewed|dismissed|actioned`: paginated `{ reports, currentPage, limit, totalReports, totalPages }`, including reporter/reviewer usernames and target summary.
- `PATCH /api/admin/reports/:reportId`: body `{ "status": "reviewed"|"dismissed"|"actioned" }`; sets reviewer and review timestamp. Success `{ "report": { ... } }`.
- `DELETE /api/admin/posts/:postId`: removes the post and dependent interactions, returns `{ "message": "Post removed" }`.
- `DELETE /api/admin/comments/:commentId`: soft-deletes comment and marks its pending reports actioned; returns `{ "message": "Comment removed" }`.

Non-admin users receive `403`. Roles are never accepted from request bodies.

## Models, indexes, and performance notes

- `Post`: status/publication, author/status/creation, status/tags/publication, status/category/publication, status/title, and text indexes over title/excerpt/content/tags. Slug is unique.
- `Like`: unique `(post,user)` plus `(post,createdAt)`.
- `Bookmark`: unique `(post,user)` plus `(user,createdAt)`.
- `Comment`: post/author indexes and `(post,parent,createdAt)`.
- `Notification`: `(recipient,createdAt)` and `(recipient,readAt,createdAt)`.
- `Report`: partial unique `(reporter,targetType,target,status)` for pending reports and `(status,createdAt)`.

List endpoints have bounded page sizes and deterministic tie-breakers for feed/comment/bookmark/notification pages. Offset pagination can become slower at very large offsets. Popular feed calculates like totals by aggregation and may need a denormalized counter or materialized ranking if traffic grows. Post removal uses multiple MongoDB operations without a transaction; deployments requiring atomic cascade behavior should configure a transaction-capable replica set and decide an operational policy. Mongo text-index language/ranking semantics are MongoDB's built-in text search; tags are normalized slugs rather than a separate Tag collection.

## Verification

Backend tests are run from `backend/` with `npm test`. Integration tests use `mongodb-memory-server` and do not use production database credentials. See `backend/test/community.api.test.js` and `backend/test/post.api.test.js` for concrete success and failure scenarios.
