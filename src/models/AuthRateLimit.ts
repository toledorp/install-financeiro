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

const AuthRateLimit =
  (mongoose.models.AuthRateLimit as mongoose.Model<
    mongoose.InferSchemaType<typeof AuthRateLimitSchema>
  > | undefined) || mongoose.model("AuthRateLimit", AuthRateLimitSchema);

export default AuthRateLimit;
