import { civilDateDistanceInDays, dateToCivilDate } from "./financial-date.ts";
import { compareMoney } from "./money.ts";

export type TransferMovement = {
  _id: unknown;
  tipo?: string | null;
  status?: string | null;
  origem?: string | null;
  conciliacaoStatus?: string | null;
  conciliadoComId?: unknown;
  valor?: number;
  bankAccountId?: unknown;
  bankAccountDestinoId?: unknown;
  transferenciaComId?: unknown;
  dataPagamento?: string | Date | null;
  dataVencimento?: string | Date | null;
};

export type TransferCandidate = TransferMovement & {
  descricao?: string;
};

export type TransferUpdateModel = {
  updateOne: (
    filter: Record<string, unknown>,
    update: Record<string, unknown>,
    options: { session: unknown },
  ) => Promise<{ matchedCount: number }>;
};

export type TransferSession = {
  withTransaction: (callback: () => Promise<void>) => Promise<void>;
};

export class TransferLinkConflictError extends Error {}

function idOf(value: unknown) {
  return value === undefined || value === null ? "" : String(value);
}

function dateOf(movement: TransferMovement) {
  const value = movement.dataPagamento || movement.dataVencimento;
  if (!value) return null;
  try {
    return dateToCivilDate(value);
  } catch {
    return null;
  }
}

export function areTransferDatesCompatible(
  first: TransferMovement,
  second: TransferMovement,
  maxDays = 3,
) {
  const firstDate = dateOf(first);
  const secondDate = dateOf(second);
  if (!firstDate || !secondDate) return false;
  return civilDateDistanceInDays(firstDate, secondDate) <= maxDays;
}

export function isReciprocalTransferPair(
  first: TransferMovement,
  second: TransferMovement,
) {
  const firstId = idOf(first._id);
  const secondId = idOf(second._id);
  const firstSource = idOf(first.bankAccountId);
  const firstDestination = idOf(first.bankAccountDestinoId);
  const secondSource = idOf(second.bankAccountId);
  const secondDestination = idOf(second.bankAccountDestinoId);

  const firstIsSource =
    Boolean(firstDestination) &&
    !secondDestination &&
    firstDestination === secondSource;
  const secondIsSource =
    Boolean(secondDestination) &&
    !firstDestination &&
    secondDestination === firstSource;

  return (
    Boolean(firstId && secondId && firstId !== secondId) &&
    first.tipo === "Transferencia" &&
    second.tipo === "Transferencia" &&
    (first.status === undefined ||
      second.status === undefined ||
      first.status === second.status) &&
    idOf(first.transferenciaComId) === secondId &&
    idOf(second.transferenciaComId) === firstId &&
    Boolean(firstSource && firstDestination && secondSource) &&
    firstSource !== firstDestination &&
    secondSource !== secondDestination &&
    (firstIsSource || secondIsSource) &&
    typeof first.valor === "number" &&
    typeof second.valor === "number" &&
    compareMoney(first.valor, second.valor) === 0 &&
    areTransferDatesCompatible(first, second)
  );
}

export function isSourceTransferMovement(
  movement: TransferMovement,
  related: TransferMovement,
) {
  return (
    isReciprocalTransferPair(movement, related) &&
    Boolean(movement.bankAccountDestinoId)
  );
}

export function isTransferPairDeletionSafe(
  first: TransferMovement,
  second: TransferMovement,
) {
  return [first, second].every(
    (movement) =>
      movement.origem !== "CSV" &&
      movement.origem !== "OFX" &&
      movement.conciliacaoStatus !== "Conciliado" &&
      !movement.conciliadoComId,
  );
}

export function isCanonicalTransfer(
  movement: TransferMovement,
  movements: TransferMovement[],
) {
  if (movement.tipo !== "Transferencia" || !movement.transferenciaComId)
    return true;

  const related = movements.find(
    (candidate) => idOf(candidate._id) === idOf(movement.transferenciaComId),
  );
  if (!related || !isReciprocalTransferPair(movement, related)) return false;

  return isSourceTransferMovement(movement, related);
}

function descriptionWords(value: string) {
  const genericWords = new Set([
    "transferencia",
    "pix",
    "ted",
    "doc",
    "movimento",
    "pagamento",
    "banco",
    "conta",
    "entre",
    "interna",
    "interno",
    "origem",
    "destino",
    "propria",
    "mesmo",
    "mesma",
  ]);
  return new Set(
    value
      .toLocaleLowerCase("pt-BR")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length >= 3 && !genericWords.has(word)),
  );
}

export function hasTransferEvidence(
  first: TransferCandidate,
  second: TransferCandidate,
) {
  if (!first.descricao || !second.descricao) return false;
  const secondWords = descriptionWords(second.descricao);
  return [...descriptionWords(first.descricao)].some((word) =>
    secondWords.has(word),
  );
}

export function selectTransferCandidate(
  source: TransferCandidate,
  candidates: TransferCandidate[],
) {
  const matches = candidates.filter(
    (candidate) =>
      candidate.tipo !== source.tipo &&
      !candidate.transferenciaComId &&
      (!source.bankAccountId ||
        !candidate.bankAccountId ||
        idOf(source.bankAccountId) !== idOf(candidate.bankAccountId)) &&
      typeof candidate.valor === "number" &&
      typeof source.valor === "number" &&
      compareMoney(candidate.valor, source.valor) === 0 &&
      areTransferDatesCompatible(source, candidate) &&
      hasTransferEvidence(source, candidate),
  );
  return matches.length === 1 ? matches[0] : null;
}

export async function linkTransferPair(
  model: TransferUpdateModel,
  session: TransferSession,
  sourceId: unknown,
  sourceDestinationId: unknown,
  candidateId: unknown,
) {
  let linked = false;
  await session.withTransaction(async () => {
    const sourceResult = await model.updateOne(
      { _id: sourceId, transferenciaComId: { $exists: false } },
      {
        $set: {
          tipo: "Transferencia",
          bankAccountDestinoId: sourceDestinationId,
          transferenciaComId: candidateId,
        },
      },
      { session },
    );
    if (sourceResult.matchedCount !== 1) throw new TransferLinkConflictError();

    const candidateResult = await model.updateOne(
      { _id: candidateId, transferenciaComId: { $exists: false } },
      {
        $set: {
          tipo: "Transferencia",
          transferenciaComId: sourceId,
        },
        $unset: { bankAccountDestinoId: "" },
      },
      { session },
    );
    if (candidateResult.matchedCount !== 1)
      throw new TransferLinkConflictError();
    linked = true;
  });
  return linked;
}
