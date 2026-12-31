import mongoose from "mongoose";

const AuthUserSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, trim: true, unique: true, index: true, maxlength: 80 },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["viewer"], default: "viewer" },
    ativo: { type: Boolean, default: true },
  },
  // The current Atlas database user is scoped to the existing authsessions
  // collection. User documents are distinguished by username/ativo and are
  // never matched by AuthSession's tokenHash queries.
  { timestamps: true, collection: "authsessions" },
);

export type AuthUserData = mongoose.InferSchemaType<typeof AuthUserSchema>;

const AuthUser: mongoose.Model<AuthUserData> =
  (mongoose.models.AuthUser as mongoose.Model<AuthUserData> | undefined) ??
  mongoose.model<AuthUserData>("AuthUser", AuthUserSchema);

export default AuthUser;
