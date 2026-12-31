import mongoose from "mongoose";

const BankAccountSchema = new mongoose.Schema(
  {
    banco: { type: String, required: true, trim: true, maxlength: 120 },
    codigoBanco: { type: String, trim: true, maxlength: 10 },
    nome: { type: String, required: true, trim: true, maxlength: 120 },
    agencia: { type: String, trim: true, maxlength: 30 },
    numero: { type: String, required: true, trim: true, maxlength: 40 },
    tipo: {
      type: String,
      enum: ["Corrente", "Poupança", "Investimento"],
      default: "Corrente",
    },
    saldoInicial: { type: Number, default: 0 },
    ativo: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export type BankAccountData = mongoose.InferSchemaType<
  typeof BankAccountSchema
>;

const BankAccount: mongoose.Model<BankAccountData> =
  (mongoose.models.BankAccount as mongoose.Model<BankAccountData> | undefined) ??
  mongoose.model<BankAccountData>("BankAccount", BankAccountSchema);

export default BankAccount;
