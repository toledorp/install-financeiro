import mongoose from "mongoose";

const SupplierSchema = new mongoose.Schema(
  {
    nomeRazaoSocial: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    tipoDocumento: {
      type: String,
      enum: ["CPF", "CNPJ"],
      required: true,
    },
    documento: {
      type: String,
      required: true,
      trim: true,
      unique: true,
      index: true,
    },
    rua: { type: String, required: true, trim: true, maxlength: 180 },
    numero: { type: String, required: true, trim: true, maxlength: 30 },
    bairro: { type: String, required: true, trim: true, maxlength: 120 },
    cidade: { type: String, required: true, trim: true, maxlength: 120 },
    estado: { type: String, required: true, trim: true, uppercase: true, minlength: 2, maxlength: 2 },
    banco: { type: String, trim: true, maxlength: 120 },
    agencia: { type: String, trim: true, maxlength: 30 },
    contaCorrente: { type: String, trim: true, maxlength: 40 },
    chavePix: { type: String, trim: true, maxlength: 180 },
    ativo: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export type SupplierData = mongoose.InferSchemaType<typeof SupplierSchema>;

const Supplier: mongoose.Model<SupplierData> =
  (mongoose.models.Supplier as mongoose.Model<SupplierData> | undefined) ??
  mongoose.model<SupplierData>("Supplier", SupplierSchema);

export default Supplier;
