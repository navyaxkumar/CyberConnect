import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../src/app.js";
import { authorizeRoles } from "../src/middleware/rbacMiddleware.js";
import { validateEnvironment } from "../src/config/env.js";

process.env.CLIENT_URL = "http://localhost:5173";

test("health endpoint reports application and database status", async () => {
  const response = await request(app).get("/api/health");

  assert.equal(response.status, 200);
  assert.equal(response.body.status, "ok");
  assert.equal(typeof response.body.db, "string");
});

test("protected endpoint rejects unauthenticated requests", async () => {
  const response = await request(app).get("/api/auth/me");

  assert.equal(response.status, 401);
  assert.equal(response.body.message, "Not authenticated");
});

test("unknown routes use the central not-found response", async () => {
  const response = await request(app).get("/api/does-not-exist");

  assert.equal(response.status, 404);
  assert.equal(response.body.message, "Route not found");
});

test("CORS rejects origins outside CLIENT_URL", async () => {
  const response = await request(app)
    .get("/api/health")
    .set("Origin", "https://untrusted.example");

  assert.equal(response.status, 403);
});

test("malformed JSON returns a safe generic error", async () => {
  const response = await request(app)
    .post("/api/auth/login")
    .set("Content-Type", "application/json")
    .send("{");

  assert.equal(response.status, 400);
  assert.equal(response.body.message, "Invalid request");
  assert.equal("stack" in response.body, false);
});

test("environment validation rejects missing critical values", () => {
  const saved = {
    JWT_SECRET: process.env.JWT_SECRET,
    MONGO_URI: process.env.MONGO_URI,
    MONGODB_URI: process.env.MONGODB_URI,
    CLIENT_URL: process.env.CLIENT_URL,
  };
  delete process.env.JWT_SECRET;
  delete process.env.MONGO_URI;
  delete process.env.MONGODB_URI;
  process.env.CLIENT_URL = "http://localhost:5173";

  try {
    assert.throws(
      () => validateEnvironment(),
      /MONGO_URI or MONGODB_URI must be set/
    );
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("environment validation rejects invalid ports", () => {
  const savedPort = process.env.PORT;
  const savedUri = process.env.MONGO_URI;
  const savedMongoUri = process.env.MONGODB_URI;
  const savedJwtSecret = process.env.JWT_SECRET;
  const savedClientUrl = process.env.CLIENT_URL;

  process.env.PORT = "70000";
  process.env.MONGO_URI ||= "mongodb://localhost:27017/test";
  process.env.JWT_SECRET ||= "test-only-secret-that-is-at-least-32-characters";
  process.env.CLIENT_URL ||= "http://localhost:5173";

  try {
    assert.throws(() => validateEnvironment(), /PORT must be an integer/);
  } finally {
    if (savedPort === undefined) delete process.env.PORT;
    else process.env.PORT = savedPort;
    if (savedUri === undefined) delete process.env.MONGO_URI;
    else process.env.MONGO_URI = savedUri;
    if (savedMongoUri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = savedMongoUri;
    if (savedJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = savedJwtSecret;
    if (savedClientUrl === undefined) delete process.env.CLIENT_URL;
    else process.env.CLIENT_URL = savedClientUrl;
  }
});

test("RBAC allows only configured roles", () => {
  const adminOnly = authorizeRoles("admin");
  let nextError;

  adminOnly({ user: { role: "user" } }, {}, (error) => {
    nextError = error;
  });

  assert.equal(nextError.status, 403);

  let nextCalled = false;
  adminOnly({ user: { role: "admin" } }, {}, (error) => {
    assert.equal(error, undefined);
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
});
