import mongoose from "mongoose";

export const NOTIFICATION_TYPES = ["post_liked", "post_commented", "comment_replied"];

const notificationSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  type: { type: String, enum: NOTIFICATION_TYPES, required: true },
  post: { type: mongoose.Schema.Types.ObjectId, ref: "Post", required: true },
  comment: { type: mongoose.Schema.Types.ObjectId, ref: "Comment", default: null },
  readAt: { type: Date, default: null },
}, { timestamps: true });

notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, readAt: 1, createdAt: -1 });

notificationSchema.set("toJSON", { transform: (_doc, ret) => { delete ret.__v; return ret; } });

export default mongoose.model("Notification", notificationSchema);
