import { body, param, query } from "express-validator";

const pageRules = [
  query("page").optional().isInt({ min: 1, max: 10000 }).withMessage("Page must be from 1 to 10000"),
  query("limit").optional().isInt({ min: 1, max: 50 }).withMessage("Limit must be from 1 to 50"),
];

export const postObjectIdRules = [param("postId").isMongoId().withMessage("Invalid post identifier")];
export const commentObjectIdRules = [param("commentId").isMongoId().withMessage("Invalid comment identifier")];
export const notificationIdRules = [param("notificationId").isMongoId().withMessage("Invalid notification identifier")];
export const reportIdRules = [param("reportId").isMongoId().withMessage("Invalid report identifier")];

export const commentListRules = [...postObjectIdRules, ...pageRules];
export const createCommentRules = [
  ...postObjectIdRules,
  body("content").isString().withMessage("Content must be a string").bail().trim()
    .isLength({ min: 1, max: 5000 }).withMessage("Comment must be 1-5000 characters"),
  body("parentCommentId").optional({ values: "null" }).isMongoId().withMessage("Invalid parent comment identifier"),
];
export const updateCommentRules = [
  ...commentObjectIdRules,
  body().custom((value) => {
    if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).some((key) => key !== "content") || !Object.hasOwn(value, "content")) {
      throw new Error("Only content may be updated");
    }
    return true;
  }),
  body("content").isString().withMessage("Content must be a string").bail().trim()
    .isLength({ min: 1, max: 5000 }).withMessage("Comment must be 1-5000 characters"),
];
export const bookmarkListRules = [...pageRules];

export const reportCreateRules = [
  body("targetType").isIn(["post", "comment"]).withMessage("Target type must be post or comment"),
  body("targetId").isMongoId().withMessage("Invalid target identifier"),
  body("reason").isString().withMessage("Reason must be a string").bail().trim()
    .isLength({ min: 5, max: 1000 }).withMessage("Reason must be 5-1000 characters"),
];
export const reportListRules = [...pageRules,
  query("status").optional().isIn(["pending", "reviewed", "dismissed", "actioned"]).withMessage("Invalid report status"),
];
export const reportUpdateRules = [
  ...reportIdRules,
  body().custom((value) => {
    if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).length !== 1 || !Object.hasOwn(value, "status")) {
      throw new Error("Only report status may be updated");
    }
    return true;
  }),
  body("status").isIn(["reviewed", "dismissed", "actioned"]).withMessage("Invalid report status"),
];

export const notificationListRules = [...pageRules,
  query("unread").optional().isBoolean().withMessage("Unread must be true or false"),
];
export const searchRules = [
  query("q").isString().withMessage("Search query is required").bail().trim()
    .isLength({ min: 2, max: 100 }).withMessage("Search query must be 2-100 characters"),
  query("type").optional().isIn(["all", "posts", "users", "tags"]).withMessage("Invalid search type"),
  ...pageRules,
];
