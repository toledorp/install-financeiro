import mongoose from "mongoose";

const TransactionSchema = new mongoose.Schema(
  {
    tipo: {
      type: String,
      enum: [
        "Receita",
        "Despesa",
        "Transferencia",
        "Emprestimo",
        "Investimento",
      ],
    },
    descricao: { type: String, required: true },
    fornecedor: String,
    centroCusto: String,
    planoContas: String,
    formaPagamento: String,
    valor: { type: Number, required: true, min: Number.MIN_VALUE },
    status: { type: String, enum: ["Pago", "Aberto", "Vencido"] },
    dataVencimento: Date,
    dataPagamento: Date,
    observacoes: String,
    origem: {
      type: String,
      enum: ["Manual", "CSV", "OFX"],
      default: "Manual",
    },
    conciliacaoStatus: {
      type: String,
      enum: ["Pendente", "Conciliado", "Divergente", "Ignorado"],
      default: "Pendente",
    },
    conciliadoEm: Date,
    conciliadoComId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Transaction",
    },
    bankAccountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "BankAccount",
    },
    bankAccountDestinoId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "BankAccount",
    },
    transferenciaComId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Transaction",
    },
  },
  { timestamps: true },
);

export type TransactionData = mongoose.InferSchemaType<
  typeof TransactionSchema
>;

const Transaction =
  (mongoose.models.Transaction as
    mongoose.Model<TransactionData> | undefined) ||
  mongoose.model("Transaction", TransactionSchema);

export default Transaction;
