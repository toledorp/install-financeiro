import mongoose from "mongoose";

const ChartAccountSchema = new mongoose.Schema(
  {
    nome: { type: String, required: true, trim: true, maxlength: 160 },
    ativo: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export type ChartAccountData = mongoose.InferSchemaType<typeof ChartAccountSchema>;

const ChartAccount =
  (mongoose.models.ChartAccount as mongoose.Model<ChartAccountData> | undefined) ||
  mongoose.model("ChartAccount", ChartAccountSchema);

export default ChartAccount;
