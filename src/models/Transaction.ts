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
    tipoDespesa: String,
    operacao: String,
    totalPagar: { type: Number, min: 0 },
    totalReceber: { type: Number, min: 0 },
    semana: { type: Number, min: 1, max: 5, validate: Number.isInteger },
    valor: { type: Number, required: true, min: Number.MIN_VALUE },
    status: { type: String, enum: ["Pago", "Aberto", "Vencido"] },
    dataVencimento: Date,
    dataPagamento: Date,
    dataRecebimento: Date,
    observacoes: String,
    referencia: { type: String, trim: true, maxlength: 200 },
    dataMovimento: Date,
    revisaoClassificacao: { type: Boolean, default: false },
    revisaoClassificacaoMotivo: { type: String, trim: true, maxlength: 500 },
    revisaoClassificacaoEm: Date,
    importFingerprint: { type: String, trim: true },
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

TransactionSchema.index(
  { bankAccountId: 1, importFingerprint: 1 },
  {
    unique: true,
    partialFilterExpression: { importFingerprint: { $type: "string" } },
  },
);

export type TransactionData = mongoose.InferSchemaType<
  typeof TransactionSchema
>;

const Transaction: mongoose.Model<TransactionData> =
  (mongoose.models.Transaction as mongoose.Model<TransactionData> | undefined) ??
  mongoose.model<TransactionData>("Transaction", TransactionSchema);

export default Transaction;
