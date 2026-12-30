import mongoose from "mongoose";

const AuthSessionSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true, unique: true, index: true },
    csrfTokenHash: { type: String, required: true },
    username: { type: String, required: true, trim: true },
    role: { type: String, enum: ["admin", "viewer"], default: "viewer" },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

AuthSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const AuthSession =
  (mongoose.models.AuthSession as mongoose.Model<
    mongoose.InferSchemaType<typeof AuthSessionSchema>
  > | undefined) || mongoose.model("AuthSession", AuthSessionSchema);

export default AuthSession;
