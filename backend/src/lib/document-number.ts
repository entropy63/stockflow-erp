import type { Prisma } from '@prisma/client';

// Human-friendly sequential document numbers, e.g. 'PO-000042'.
// Each prefix has its own PostgreSQL sequence (see the add_document_sequences
// migration). nextval() is atomic and never hands out the same value twice, so
// concurrent creates and deleted documents can't cause duplicate numbers.
const SEQUENCES = {
  PO: 'doc_seq_po',
  GR: 'doc_seq_gr',
  SO: 'doc_seq_so',
  SH: 'doc_seq_sh',
  INV: 'doc_seq_inv',
  ADJ: 'doc_seq_adj',
  TRF: 'doc_seq_trf',
} as const;

export type DocPrefix = keyof typeof SEQUENCES;

export function docNumber(prefix: string, seq: number | bigint): string {
  return `${prefix}-${String(seq).padStart(6, '0')}`;
}

export async function nextDocNumber(
  tx: Prisma.TransactionClient,
  prefix: DocPrefix,
): Promise<string> {
  const rows = await tx.$queryRawUnsafe<{ n: bigint }[]>(
    `SELECT nextval('${SEQUENCES[prefix]}') AS n`,
  );
  return docNumber(prefix, rows[0].n);
}
