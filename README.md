# CyberConnect

CyberConnect is a cybersecurity blogging and community platform that brings together cybersecurity enthusiasts, students, developers, and professionals. It provides a collaborative environment for publishing technical articles, sharing knowledge, exploring security topics, and engaging with the community.

## Project Status

Development follows a modular full-stack architecture. Cookie-based authentication, user profiles, post publishing, public feeds, search, likes, comments and replies, bookmarks, in-app notifications, reporting, and administrative moderation are integrated across the frontend and backend. Image uploads and real-time notifications are not implemented.

## Core Features

- **User Authentication:** Registration, login, logout, and protected routes.
- **Blog Publishing:** Create, edit, delete, and manage technical articles.
- **Markdown Editor:** Structured articles with live preview.
- **Image Uploads:** Cover images, profile pictures, and in-article images.
- **Comments & Discussions:** Comment on articles and take part in discussions.
- **Likes & Bookmarks:** Interact with articles and save content for later.
- **Tags & Categories:** Organise articles by cybersecurity domain and topic.
- **User Profiles:** Biographies, profile images, and published articles.
- **Search & Discovery:** Search articles, users, and tags.
- **Content Moderation:** Report inappropriate content and use administrative moderation tools.

## Technology Stack

### Frontend
- React.js
- React Router
- Tailwind CSS
- Axios
- React Markdown

### Backend
- Node.js
- Express.js
- REST API architecture

### Database & Storage
- MongoDB
- Mongoose ODM
- Cloudinary for image storage

## Application Architecture

The application follows a layered client-server structure:

```text
React Frontend -> Axios -> REST API -> Express.js -> Middleware -> Controllers -> Services -> Mongoose Models -> MongoDB
```

Project layout:

```text
frontend/
  src/
    components/
    pages/
    layouts/
    context/
    hooks/
    services/
    utils/
    App.jsx
    main.jsx

backend/
  src/
    config/
    controllers/
    middleware/
    models/
    routes/
    services/
    validators/
    utils/
    app.js
    server.js
```

## Database Models

- **Users:** Credentials, profile information, roles, and user details.
- **Posts:** Titles, Markdown content, cover images, authors, tags, and publication status.
- **Comments:** Content, associated article, author, and parent comment reference.
- **Tags:** Names, identifiers, and associated categories.
- **Likes:** User and article references for each like.
- **Bookmarks:** User-specific saved articles.
- **Reports:** Reported content, reporting user, reason, and moderation status.

Relationships are maintained with MongoDB document references where appropriate.

## Configuration

The backend expects its settings from environment variables. Do not commit secrets to source control; use a local `.env` file (git-ignored) or your deployment's secret manager.

Create local environment files from the examples before starting the app:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Replace the placeholders in `backend/.env` with your local MongoDB connection string and a newly generated random `JWT_SECRET` (at least 32 characters). The backend accepts either `MONGO_URI` or `MONGODB_URI`. `CLIENT_URL` must match the frontend origin. The frontend `VITE_API_URL` is a public API base URL, not a secret.

Example backend variables:

```text
PORT
MONGO_URI (or MONGODB_URI)
JWT_SECRET
JWT_EXPIRES_DAYS
CLIENT_URL
COOKIE_SAME_SITE
COOKIE_DOMAIN
CLOUDINARY_CLOUD_NAME
CLOUDINARY_API_KEY
CLOUDINARY_API_SECRET
```

`JWT_SECRET` should be a long, random value. `CLIENT_URL` is used for the restricted CORS configuration.
`COOKIE_SAME_SITE` accepts `lax`, `strict`, or `none`; `lax` is the safe default. `COOKIE_DOMAIN` is optional and should only be set to a parent domain that is intentionally shared by the frontend and API.

Never commit real credentials, tokens, passwords, or local `.env` files. The repository ignores `.env` and `.env.*` files while keeping `.env.example` files tracked. If a credential was exposed, rotate or revoke it even after removing it from the files; deleting it from the current version does not remove it from Git history or other clones.

## Run Locally

From the repository root:

```bash
# Backend
cd backend
npm install
npm run dev

# Frontend (in a second terminal)
cd frontend
npm install
npm run dev
```

Health check :

```text
GET /api/health
```

## Authentication And Authorization

Authentication uses JSON Web Tokens (JWT).

- Passwords are hashed with bcrypt before storage and never returned.
- Protected endpoints use a JWT in the HTTP-only `token` cookie; browser code must never read or store the JWT.
- Role-based access control distinguishes regular users and administrators.
- Users may only modify or delete their own articles.
- Administrative operations require the Admin role.
- Ownership is verified on the server and never trusted from client requests.
- Logout clears the authentication and CSRF cookies.
- Authenticated state-changing requests use a signed double-submit CSRF token. The frontend obtains it from `GET /api/auth/csrf` and sends it as `X-CSRF-Token`; its Axios client handles this automatically. Login and registration are exempt; authenticated logout requires the token.

Primary auth endpoints:

```text
POST /api/auth/register
POST /api/auth/login
POST /api/auth/logout
GET  /api/auth/me
GET  /api/auth/csrf
```

Public registration always creates a regular user. To promote an existing account, set `ENABLE_ADMIN_PROVISIONING=true` and `ADMIN_EMAIL` in the backend environment, then run `npm run provision-admin` from `backend`. The command requires the configured MongoDB URI, fails unless the account already exists, and should be run as a controlled operator action; unset the flag afterward. No admin credentials are created by the application.

## API Groups

```text
/api/auth
/api/users
/api/posts
/api/comments
/api/tags
/api/bookmarks
/api/reports
/api/admin
```

### Posts (backend)
```text
GET    /api/posts?page=1&limit=10
GET    /api/posts/:slug
POST   /api/posts
PATCH  /api/posts/:id
DELETE /api/posts/:id
```

Post creation, editing, and deletion require cookie authentication and CSRF protection. Public reads include only published posts. Authors can read their own drafts; administrators can manage any post. Image uploads are not implemented.

### Comments & Interactions
```text
GET  /api/posts/:id/comments
POST /api/posts/:id/comments
POST /api/posts/:id/like
GET  /api/posts/:id/like
POST /api/posts/:id/like
DELETE /api/posts/:id/like
GET  /api/bookmarks
POST /api/bookmarks/:postId
DELETE /api/bookmarks/:postId
GET  /api/notifications
POST /api/reports
GET  /api/search
```

### User Profiles
```text
GET   /api/users/me
PATCH /api/users/me
GET   /api/users/:username
```

### Administration
```text
GET    /api/admin/reports
PATCH  /api/admin/reports/:id
DELETE /api/admin/posts/:id
```

The routes above are available in the backend. The complete request, response, authorization, validation, and pagination contract—including comment updates, notification read actions, and admin moderation routes—is documented in [Community API documentation](docs/api/community-api.md). All authenticated state-changing requests require the existing CSRF header in addition to the HTTP-only authentication cookie.

## Content Management (backend status)

- The backend stores Markdown source and supports draft and published posts, tags, excerpts, editing, and deletion.
- Article editor and live Markdown preview are implemented; image insertion and uploads are planned.
- Markdown is not rendered or sanitized by the backend. A future renderer must keep raw HTML disabled (the default behavior in `react-markdown`). If raw HTML support is ever enabled, sanitize the rendered HTML with a maintained sanitizer such as `rehype-sanitize` and its safe schema; never render stored Markdown or raw HTML as trusted HTML.

## Security Notes

- Passwords are hashed with bcrypt.
- JWT-based authentication with role-based access control.
- Server-side ownership verification.
- Request validation and sanitisation.
- Markdown is stored as untrusted source; rendering safeguards are required in any future frontend.
- File type and size validation for image uploads.
- Rate limiting on authentication and sensitive endpoints.
- Secure HTTP headers using Helmet.
- Sensitive credentials come from environment configuration, not source.
- CORS is restricted rather than unrestricted wildcard.

## Development Scope

**Phase 0 – Foundation:** frontend and backend setup, MongoDB integration, architecture and routing.

**Phase 1 – Authentication and security:** registration, cookie JWT authentication, CSRF protection, and authorization.

**Phase 2 – User profile backend:** private and public profile APIs.

**Phase 3 – User profile frontend:** profile experience.

**Phase 4 – Article backend:** posts, ownership, drafts, publishing, and pagination (implemented).

**Phase 5 – Community features:** backend comments, likes, bookmarks, search, notifications, reporting, and moderation APIs (implemented; frontend integration remains separate work).

**Phase 6 – Administration and deployment:** production rollout and operational hardening (planned; moderation APIs are implemented).

## Testing

Backend tests use Node's test runner and Supertest. Authentication, profile, post, community, and moderation integration cases run against an isolated in-memory MongoDB instance and do not connect to `MONGO_URI` or `MONGODB_URI`. Run `cd backend && npm test`, `cd frontend && npm run build`, and `cd frontend && npm run lint` for the available verification checks. Automated browser journeys and external deployment verification remain planned.

## Future Enhancements

The following are intentionally outside the initial scope:

- Follow and connect functionality
- Real-time notifications
- Contributor reputation and ranking
- Trending articles and personalised recommendations
- CTF challenges and cybersecurity competitions
- Integration with cybersecurity news and threat intelligence sources
- Verified contributor profiles

## Project Objectives

CyberConnect aims to establish a dedicated digital ecosystem for cybersecurity knowledge sharing, technical publishing, and community collaboration, combining content creation, interactive discussions, and secure user management.
