import mongoose from "mongoose";

export const REPORT_STATUSES = ["pending", "reviewed", "dismissed", "actioned"];
export const REPORT_TARGET_TYPES = ["post", "comment"];

const reportSchema = new mongoose.Schema({
  targetType: { type: String, enum: REPORT_TARGET_TYPES, required: true },
  target: { type: mongoose.Schema.Types.ObjectId, required: true },
  reporter: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  reason: { type: String, required: true, trim: true, minlength: 5, maxlength: 1000 },
  status: { type: String, enum: REPORT_STATUSES, default: "pending", required: true },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  reviewedAt: { type: Date, default: null },
}, { timestamps: true });

reportSchema.index({ reporter: 1, targetType: 1, target: 1, status: 1 }, {
  unique: true,
  partialFilterExpression: { status: "pending" },
});
reportSchema.index({ status: 1, createdAt: 1 });

reportSchema.set("toJSON", { transform: (_doc, ret) => { delete ret.__v; return ret; } });

export default mongoose.model("Report", reportSchema);
