import mongoose from "mongoose";

const commentSchema = new mongoose.Schema({
  post: { type: mongoose.Schema.Types.ObjectId, ref: "Post", required: true, index: true },
  author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  parent: { type: mongoose.Schema.Types.ObjectId, ref: "Comment", default: null },
  content: { type: String, required: true, trim: true, minlength: 1, maxlength: 5000 },
  deletedAt: { type: Date, default: null },
}, { timestamps: true });

commentSchema.index({ post: 1, parent: 1, createdAt: 1 });

commentSchema.set("toJSON", { transform: (_doc, ret) => { delete ret.__v; return ret; } });

export default mongoose.model("Comment", commentSchema);
