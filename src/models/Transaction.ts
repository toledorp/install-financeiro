import mongoose from "mongoose";

const TransactionSchema = new mongoose.Schema(
  {
    tipo: {
      type: String,
      enum: ["Receita", "Despesa", "Transferencia", "Emprestimo", "Investimento"],
    },
    descricao: { type: String, required: true },
    fornecedor: String,
    centroCusto: String,
    planoContas: String,
    formaPagamento: String,
    valor: { type: Number, required: true },
    status: { type: String, enum: ["Pago", "Aberto", "Vencido"] },
    dataVencimento: Date,
    dataPagamento: Date,
    observacoes: String,
  },
  { timestamps: true },
);

export type TransactionData = mongoose.InferSchemaType<typeof TransactionSchema>;

const Transaction =
  (mongoose.models.Transaction as mongoose.Model<TransactionData> | undefined) ||
  mongoose.model("Transaction", TransactionSchema);

export default Transaction;