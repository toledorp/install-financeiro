import mongoose from "mongoose";

const AuthRateLimitSchema = new mongoose.Schema(
  {
    keyHash: { type: String, required: true, unique: true, index: true },
    windowStartedAt: { type: Date, required: true },
    attempts: { type: Number, required: true, default: 0 },
    blockedUntil: { type: Date, default: null },
  },
  { timestamps: true },
);

type AuthRateLimitData = mongoose.InferSchemaType<typeof AuthRateLimitSchema>;

const AuthRateLimit: mongoose.Model<AuthRateLimitData> =
  (mongoose.models.AuthRateLimit as mongoose.Model<AuthRateLimitData> | undefined) ??
  mongoose.model<AuthRateLimitData>("AuthRateLimit", AuthRateLimitSchema);

export default AuthRateLimit;
