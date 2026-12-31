import mongoose from "mongoose";

const CostCenterSchema = new mongoose.Schema(
  {
    nome: { type: String, required: true, trim: true, maxlength: 120 },
    ativo: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export type CostCenterData = mongoose.InferSchemaType<typeof CostCenterSchema>;

const CostCenter: mongoose.Model<CostCenterData> =
  (mongoose.models.CostCenter as mongoose.Model<CostCenterData> | undefined) ??
  mongoose.model<CostCenterData>("CostCenter", CostCenterSchema);

export default CostCenter;
