// Human-friendly sequential document numbers, e.g. docNumber('PO', 42) => 'PO-000042'.
// Callers derive the sequence from a row count inside the same transaction that
// creates the document. `number` columns are @unique, so the rare race just
// surfaces as a 409 the client can retry — acceptable for this MVP.
export function docNumber(prefix: string, seq: number): string {
  return `${prefix}-${String(seq).padStart(6, '0')}`;
}
