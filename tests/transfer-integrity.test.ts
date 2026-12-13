import assert from "node:assert/strict";
import test from "node:test";

import {
  isCanonicalTransfer,
  isReciprocalTransferPair,
  isTransferPairDeletionSafe,
  linkTransferPair,
  selectTransferCandidate,
  TransferLinkConflictError,
} from "../src/lib/transfer-integrity.ts";
import {
  calculateBankSummary,
  getBankMovements,
} from "../src/lib/bank-report.ts";

const sourceId = "000000000000000000000001";
const destinationId = "000000000000000000000002";
const firstId = "000000000000000000000010";
const secondId = "000000000000000000000020";

function movement(overrides: Record<string, unknown> = {}) {
  return {
    _id: firstId,
    tipo: "Transferencia",
    status: "Pago",
    descricao: "Transferência interna unidade central",
    valor: 2000,
    bankAccountId: sourceId,
    bankAccountDestinoId: destinationId,
    transferenciaComId: secondId,
    dataPagamento: "2026-12-13",
    ...overrides,
  };
}

test("aceita uma transferência manual com contas distintas", () => {
  assert.equal(
    isReciprocalTransferPair(
      movement(),
      movement({
        _id: secondId,
        bankAccountId: destinationId,
        bankAccountDestinoId: undefined,
        transferenciaComId: firstId,
      }),
    ),
    true,
  );
});

test("a direção não depende da ordem dos ObjectIds", () => {
  const source = movement({
    _id: "000000000000000000000030",
    transferenciaComId: "000000000000000000000005",
  });
  const destination = movement({
    _id: "000000000000000000000005",
    bankAccountId: destinationId,
    bankAccountDestinoId: undefined,
    transferenciaComId: "000000000000000000000030",
  });
  assert.equal(isCanonicalTransfer(source, [source, destination]), true);
  assert.equal(isCanonicalTransfer(destination, [source, destination]), false);
});

test("não valida silenciosamente pares com status incompatíveis", () => {
  const source = movement();
  const destination = movement({
    _id: secondId,
    bankAccountId: destinationId,
    bankAccountDestinoId: undefined,
    transferenciaComId: firstId,
    status: "Aberto",
  });
  assert.equal(isReciprocalTransferPair(source, destination), false);
});

test("rejeita origem e destino iguais", () => {
  assert.equal(
    isReciprocalTransferPair(
      movement({ bankAccountDestinoId: sourceId }),
      movement({
        _id: secondId,
        bankAccountId: sourceId,
        bankAccountDestinoId: undefined,
        transferenciaComId: firstId,
      }),
    ),
    false,
  );
});

test("rejeita origem inexistente no par", () => {
  assert.equal(
    isReciprocalTransferPair(
      movement({ bankAccountId: undefined }),
      movement({
        _id: secondId,
        bankAccountId: destinationId,
        bankAccountDestinoId: undefined,
        transferenciaComId: firstId,
      }),
    ),
    false,
  );
});

test("rejeita destino inexistente no par", () => {
  assert.equal(
    isReciprocalTransferPair(
      movement({ bankAccountDestinoId: undefined }),
      movement({
        _id: secondId,
        bankAccountId: destinationId,
        bankAccountDestinoId: undefined,
        transferenciaComId: firstId,
      }),
    ),
    false,
  );
});

test("identifica dois movimentos de extratos com evidência suficiente", () => {
  const selected = selectTransferCandidate(
    {
      _id: firstId,
      tipo: "Despesa",
      valor: 2000,
      descricao: "Transferência unidade central 123",
      dataPagamento: "2026-12-13",
    },
    [
      {
        _id: secondId,
        tipo: "Receita",
        valor: 2000,
        descricao: "Transferência unidade central 123",
        dataPagamento: "2026-12-14",
      },
    ],
  );
  assert.equal(selected?._id, secondId);
});

test("não converte movimentos de mesma direção", () => {
  assert.equal(
    selectTransferCandidate(
      {
        _id: firstId,
        tipo: "Despesa",
        valor: 2000,
        descricao: "Unidade 123",
        dataPagamento: "2026-12-13",
      },
      [
        {
          _id: secondId,
          tipo: "Despesa",
          valor: 2000,
          descricao: "Unidade 123",
          dataPagamento: "2026-12-13",
        },
      ],
    ),
    null,
  );
});

test("não usa valor e descrição genérica como evidência suficiente", () => {
  assert.equal(
    selectTransferCandidate(
      {
        _id: firstId,
        tipo: "Despesa",
        valor: 2000,
        descricao: "Transferência PIX",
        dataPagamento: "2026-12-13",
      },
      [
        {
          _id: secondId,
          tipo: "Receita",
          valor: 2000,
          descricao: "Transferência PIX",
          dataPagamento: "2026-12-13",
        },
      ],
    ),
    null,
  );
});

test("não converte múltiplos candidatos ambíguos", () => {
  const source = {
    _id: firstId,
    tipo: "Despesa",
    valor: 2000,
    descricao: "Unidade central 123",
    dataPagamento: "2026-12-13",
  };
  const candidates = [
    {
      _id: secondId,
      tipo: "Receita",
      valor: 2000,
      descricao: "Unidade central 123",
      dataPagamento: "2026-12-13",
    },
    {
      _id: "000000000000000000000021",
      tipo: "Receita",
      valor: 2000,
      descricao: "Unidade central 123",
      dataPagamento: "2026-12-14",
    },
  ];
  assert.equal(selectTransferCandidate(source, candidates), null);
});

test("não reutiliza movimento já relacionado", () => {
  assert.equal(
    selectTransferCandidate(
      {
        _id: firstId,
        tipo: "Despesa",
        valor: 2000,
        descricao: "Unidade 123",
        dataPagamento: "2026-12-13",
      },
      [
        {
          _id: secondId,
          tipo: "Receita",
          valor: 2000,
          descricao: "Unidade 123",
          transferenciaComId: "000000000000000000000030",
          dataPagamento: "2026-12-13",
        },
      ],
    ),
    null,
  );
});

test("rejeita datas incompatíveis", () => {
  assert.equal(
    isReciprocalTransferPair(
      movement({ dataPagamento: "2026-12-13" }),
      movement({
        _id: secondId,
        bankAccountId: destinationId,
        bankAccountDestinoId: undefined,
        transferenciaComId: firstId,
        dataPagamento: "2026-12-20",
      }),
    ),
    false,
  );
});

test("seleciona somente o candidato de conta própria fornecido pela consulta", () => {
  const ownCandidates = [
    {
      _id: secondId,
      tipo: "Receita",
      valor: 2000,
      descricao: "Unidade 123",
      dataPagamento: "2026-12-13",
    },
  ];
  assert.ok(
    selectTransferCandidate(
      {
        _id: firstId,
        tipo: "Despesa",
        valor: 2000,
        descricao: "Unidade 123",
        dataPagamento: "2026-12-13",
      },
      ownCandidates,
    ),
  );
});

test("deduplica apenas o documento canônico do par", () => {
  const first = movement();
  const second = movement({
    _id: secondId,
    bankAccountId: destinationId,
    bankAccountDestinoId: undefined,
    transferenciaComId: firstId,
  });
  assert.equal(isCanonicalTransfer(first, [first, second]), true);
  assert.equal(isCanonicalTransfer(second, [first, second]), false);
});

test("mantém pares incompletos visíveis para compatibilidade histórica", () => {
  const first = movement();
  const second = movement({
    _id: secondId,
    transferenciaComId: "000000000000000000000099",
  });
  assert.equal(isCanonicalTransfer(first, [first, second]), false);
  assert.equal(isCanonicalTransfer(second, [first, second]), false);
});

test("mantém transferência manual sem vínculo relacionado", () => {
  assert.equal(
    isCanonicalTransfer(movement({ transferenciaComId: undefined }), [
      movement({ transferenciaComId: undefined }),
    ]),
    true,
  );
});

test("calcula saldo correto da origem e do destino sem dupla contabilização", () => {
  const first = movement();
  const second = movement({
    _id: secondId,
    bankAccountId: destinationId,
    bankAccountDestinoId: undefined,
    transferenciaComId: firstId,
  });
  const transactions = [first, second];
  const accounts = [
    { _id: sourceId, banco: "A", nome: "Conta A", saldoInicial: 10000 },
    { _id: destinationId, banco: "B", nome: "Conta B", saldoInicial: 5000 },
  ];
  const source = calculateBankSummary(
    accounts,
    getBankMovements(transactions, sourceId, "", ""),
    sourceId,
  );
  const destination = calculateBankSummary(
    accounts,
    getBankMovements(transactions, destinationId, "", ""),
    destinationId,
  );
  assert.equal(source.saldoFinal, 8000);
  assert.equal(destination.saldoFinal, 7000);
});

test("mantém saldo consolidado inalterado", () => {
  const transactions = [
    movement(),
    movement({
      _id: secondId,
      bankAccountId: destinationId,
      bankAccountDestinoId: undefined,
      transferenciaComId: firstId,
    }),
  ];
  const accounts = [
    { _id: sourceId, banco: "A", nome: "Conta A", saldoInicial: 10000 },
    { _id: destinationId, banco: "B", nome: "Conta B", saldoInicial: 5000 },
  ];
  const total = accounts.reduce(
    (sum, account) =>
      sum +
      calculateBankSummary(
        accounts,
        getBankMovements(transactions, account._id, "", ""),
        account._id,
      ).saldoFinal,
    0,
  );
  assert.equal(total, 15000);
});

test("filtra um par com datas diferentes sem duplicar ou inverter o movimento", () => {
  const source = movement({ dataPagamento: "2026-12-13" });
  const destination = movement({
    _id: secondId,
    bankAccountId: destinationId,
    bankAccountDestinoId: undefined,
    transferenciaComId: firstId,
    dataPagamento: "2026-12-16",
  });
  const transactions = [destination, source];
  assert.equal(
    getBankMovements(transactions, sourceId, "2026-12-13", "2026-12-13").length,
    1,
  );
  assert.equal(
    getBankMovements(transactions, destinationId, "2026-12-16", "2026-12-16")
      .length,
    0,
  );
  assert.equal(
    getBankMovements(transactions, sourceId, "2026-12-16", "2026-12-16").length,
    0,
  );
});

test("a ordem dos documentos retornados não altera o saldo", () => {
  const source = movement();
  const destination = movement({
    _id: secondId,
    bankAccountId: destinationId,
    bankAccountDestinoId: undefined,
    transferenciaComId: firstId,
  });
  const accounts = [
    { _id: sourceId, banco: "A", nome: "Conta A", saldoInicial: 10000 },
    { _id: destinationId, banco: "B", nome: "Conta B", saldoInicial: 5000 },
  ];
  const movements = getBankMovements([destination, source], sourceId, "", "");
  assert.equal(
    calculateBankSummary(accounts, movements, sourceId).saldoFinal,
    8000,
  );
});

test("exclui transferência dos movimentos externos", () => {
  const movements = getBankMovements(
    [movement({ transferenciaComId: undefined })],
    sourceId,
    "",
    "",
  );
  assert.equal(movements[0].direction, "Saída");
  assert.equal(movements[0].signedValue, -2000);
});

test("atualiza o vínculo dos dois documentos em ordem dentro da transação", async () => {
  const calls: string[] = [];
  const model = {
    updateOne: async () => {
      calls.push("update");
      return { matchedCount: 1 };
    },
  };
  const session = {
    withTransaction: async (callback: () => Promise<void>) => callback(),
  };
  assert.equal(
    await linkTransferPair(model, session, firstId, destinationId, secondId),
    true,
  );
  assert.deepEqual(calls, ["update", "update"]);
});

test("a associação preserva a origem real quando ela tem o maior ObjectId", async () => {
  const updates: Array<Record<string, unknown>> = [];
  const model = {
    updateOne: async (
      filter: Record<string, unknown>,
      update: Record<string, unknown>,
    ) => {
      updates.push({ filter, update });
      return { matchedCount: 1 };
    },
  };
  const session = {
    withTransaction: async (callback: () => Promise<void>) => callback(),
  };
  await linkTransferPair(
    model,
    session,
    "000000000000000000000030",
    destinationId,
    "000000000000000000000005",
  );
  assert.equal(
    (updates[0].filter as Record<string, unknown>)._id,
    "000000000000000000000030",
  );
  assert.equal(
    (updates[0].update as Record<string, Record<string, unknown>>).$set
      .bankAccountDestinoId,
    destinationId,
  );
  assert.deepEqual((updates[1].update as Record<string, unknown>).$unset, {
    bankAccountDestinoId: "",
  });
});

test("aborta atualização parcial quando o segundo movimento já foi usado", async () => {
  let call = 0;
  const model = {
    updateOne: async () => ({ matchedCount: ++call === 1 ? 1 : 0 }),
  };
  const session = {
    withTransaction: async (callback: () => Promise<void>) => callback(),
  };
  await assert.rejects(
    linkTransferPair(model, session, firstId, destinationId, secondId),
    TransferLinkConflictError,
  );
});

test("uma segunda tentativa concorrente não reutiliza o mesmo movimento", async () => {
  let calls = 0;
  const model = {
    updateOne: async () => {
      calls += 1;
      return { matchedCount: calls <= 2 ? 1 : 0 };
    },
  };
  const session = {
    withTransaction: async (callback: () => Promise<void>) => callback(),
  };
  await linkTransferPair(model, session, firstId, destinationId, secondId);
  await assert.rejects(
    linkTransferPair(
      model,
      session,
      "000000000000000000000030",
      sourceId,
      secondId,
    ),
    TransferLinkConflictError,
  );
});

test("preserva pares históricos válidos com datas próximas", () => {
  assert.equal(
    isReciprocalTransferPair(
      movement(),
      movement({
        _id: secondId,
        bankAccountId: destinationId,
        bankAccountDestinoId: undefined,
        transferenciaComId: firstId,
        dataPagamento: "2026-12-16",
      }),
    ),
    true,
  );
});

test("não oculta par histórico inconsistente com valores diferentes", () => {
  const first = movement();
  const second = movement({
    _id: secondId,
    bankAccountId: destinationId,
    bankAccountDestinoId: undefined,
    transferenciaComId: firstId,
    valor: 1999,
  });
  assert.equal(isCanonicalTransfer(first, [first, second]), false);
  assert.equal(isCanonicalTransfer(second, [first, second]), false);
});

test("protege a exclusão de movimentos importados ou conciliados", () => {
  const source = movement({ origem: "OFX" });
  const destination = movement({
    _id: secondId,
    bankAccountId: destinationId,
    bankAccountDestinoId: undefined,
    transferenciaComId: firstId,
    origem: "OFX",
    conciliacaoStatus: "Conciliado",
    conciliadoComId: "000000000000000000000030",
  });
  assert.equal(isTransferPairDeletionSafe(source, destination), false);
  assert.equal(
    isTransferPairDeletionSafe(
      movement({ origem: "Manual" }),
      movement({
        _id: secondId,
        bankAccountId: destinationId,
        bankAccountDestinoId: undefined,
        transferenciaComId: firstId,
        origem: "Manual",
      }),
    ),
    true,
  );
});
