import { body, param, query } from "express-validator";

const editableFields = ["title", "content", "excerpt", "category", "tags", "status"];

const allowedPostFields = (required) => body().custom((value) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Request body must be an object");
  }
  const keys = Object.keys(value);
  const unsupported = keys.filter((key) => !editableFields.includes(key));
  if (unsupported.length) throw new Error("Unsupported or protected post fields were supplied");
  if (required && (!Object.hasOwn(value, "title") || !Object.hasOwn(value, "content"))) {
    throw new Error("Title and content are required");
  }
  if (!keys.length) throw new Error("Provide at least one post field to update");
  return true;
});

const titleRules = body("title")
  .optional({ values: "undefined" })
  .isString().withMessage("Title must be a string")
  .bail()
  .trim()
  .isLength({ min: 3, max: 160 }).withMessage("Title must be 3-160 characters");

const contentRules = body("content")
  .optional({ values: "undefined" })
  .isString().withMessage("Content must be a string")
  .bail()
  .custom((value) => value.trim().length > 0 && value.length <= 100000)
  .withMessage("Content must be non-empty and at most 100000 characters");

const excerptRules = body("excerpt")
  .optional({ values: "undefined" })
  .isString().withMessage("Excerpt must be a string")
  .bail()
  .trim()
  .isLength({ max: 500 }).withMessage("Excerpt must be 500 characters or fewer");

const categoryRules = body("category")
  .optional({ values: "undefined" })
  .isString().withMessage("Category must be a string")
  .bail().trim().toLowerCase()
  .matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).withMessage("Category may contain letters, numbers, and single hyphens only")
  .isLength({ max: 40 }).withMessage("Category must be 40 characters or fewer");

const tagsRules = [
  body("tags").optional({ values: "undefined" }).isArray({ max: 10 }).withMessage("Tags must be an array of at most 10 items"),
  body("tags.*")
    .isString().withMessage("Each tag must be a string")
    .bail()
    .trim()
    .toLowerCase()
    .matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).withMessage("Tags may contain letters, numbers, and single hyphens only")
    .isLength({ max: 30 }).withMessage("Tags must be 30 characters or fewer"),
];

const statusRules = body("status")
  .optional({ values: "undefined" })
  .isIn(["draft", "published"]).withMessage("Status must be draft or published");

export const createPostRules = [allowedPostFields(true), titleRules, contentRules, excerptRules, categoryRules, ...tagsRules, statusRules];
export const updatePostRules = [allowedPostFields(false), titleRules, contentRules, excerptRules, categoryRules, ...tagsRules, statusRules];

export const postIdRules = [param("id").isMongoId().withMessage("Invalid post identifier")];
export const postSlugRules = [
  param("slug")
    .matches(/^[a-z0-9]+(?:-[a-z0-9]+)*-[a-f0-9]{8}$/)
    .withMessage("Invalid post slug"),
];

export const postListRules = [
  query("page").optional().isInt({ min: 1, max: 1000000 }).withMessage("Page must be a positive integer"),
  query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("Limit must be an integer from 1 to 100"),
];

export const feedRules = [
  query("page").optional().isInt({ min: 1, max: 10000 }).withMessage("Page must be from 1 to 10000"),
  query("limit").optional().isInt({ min: 1, max: 50 }).withMessage("Limit must be from 1 to 50"),
  query("tag").optional().isString().trim().isLength({ min: 1, max: 30 })
    .matches(/^[a-zA-Z0-9]+(?:-[a-zA-Z0-9]+)*$/).withMessage("Invalid tag"),
  query("category").optional().isString().trim().isLength({ min: 1, max: 40 })
    .matches(/^[a-zA-Z0-9]+(?:-[a-zA-Z0-9]+)*$/).withMessage("Invalid category"),
  query("author").optional().isString().trim().isLength({ min: 3, max: 30 })
    .matches(/^[a-zA-Z0-9_]+$/).withMessage("Invalid author username"),
  query("q").optional().isString().trim().isLength({ min: 2, max: 100 }).withMessage("Search query must be 2-100 characters"),
  query("sort").optional().isIn(["newest", "oldest", "updated", "popular"]).withMessage("Invalid sort order"),
];

export const minePostRules = [
  query("page").optional().isInt({ min: 1, max: 10000 }).withMessage("Page must be from 1 to 10000"),
  query("limit").optional().isInt({ min: 1, max: 50 }).withMessage("Limit must be from 1 to 50"),
  query("status").optional().isIn(["all", "draft", "published"]).withMessage("Invalid post status"),
];

export const draftListRules = [
  query("page").optional().isInt({ min: 1, max: 10000 }).withMessage("Page must be from 1 to 10000"),
  query("limit").optional().isInt({ min: 1, max: 50 }).withMessage("Limit must be from 1 to 50"),
];

export const authorPostRules = [
  param("username").matches(/^[a-zA-Z0-9_]{3,30}$/).withMessage("Invalid author username"),
  query("page").optional().isInt({ min: 1, max: 10000 }).withMessage("Page must be from 1 to 10000"),
  query("limit").optional().isInt({ min: 1, max: 50 }).withMessage("Limit must be from 1 to 50"),
];
