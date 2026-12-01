import mongoose from "mongoose";

export const POST_STATUSES = ["draft", "published"];

const postSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 160 },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*-[a-f0-9]{8}$/,
    },
    content: { type: String, required: true, maxlength: 100000 },
    excerpt: { type: String, default: "", trim: true, maxlength: 500 },
    category: { type: String, trim: true, lowercase: true, default: "general", maxlength: 40, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    tags: {
      type: [{ type: String, trim: true, lowercase: true, maxlength: 30, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ }],
      default: [],
      validate: [(tags) => tags.length <= 10, "A post may have at most 10 tags"],
    },
    status: { type: String, enum: POST_STATUSES, default: "draft", required: true },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

postSchema.index({ status: 1, publishedAt: -1, _id: -1 });
postSchema.index({ author: 1, status: 1, createdAt: -1 });
postSchema.index({ status: 1, tags: 1, publishedAt: -1, _id: -1 });
postSchema.index({ status: 1, category: 1, publishedAt: -1, _id: -1 });
postSchema.index({ status: 1, title: 1 });
postSchema.index({ title: "text", excerpt: "text", content: "text", tags: "text" });

postSchema.pre("validate", function () {
  if (this.status === "draft") this.publishedAt = null;
  if (this.status === "published" && !this.publishedAt) this.publishedAt = new Date();
});

postSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model("Post", postSchema);
