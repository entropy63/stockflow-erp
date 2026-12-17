-- One sequence per document type so numbers are unique even under concurrent
-- creates or after deletions. Each starts after the highest existing number.
CREATE SEQUENCE IF NOT EXISTS doc_seq_po;
SELECT setval('doc_seq_po', COALESCE((SELECT MAX(CAST(SUBSTRING("number" FROM '[0-9]+$') AS BIGINT)) FROM "purchase_orders"), 0) + 1, false);
CREATE SEQUENCE IF NOT EXISTS doc_seq_gr;
SELECT setval('doc_seq_gr', COALESCE((SELECT MAX(CAST(SUBSTRING("number" FROM '[0-9]+$') AS BIGINT)) FROM "goods_receipts"), 0) + 1, false);
CREATE SEQUENCE IF NOT EXISTS doc_seq_so;
SELECT setval('doc_seq_so', COALESCE((SELECT MAX(CAST(SUBSTRING("number" FROM '[0-9]+$') AS BIGINT)) FROM "sales_orders"), 0) + 1, false);
CREATE SEQUENCE IF NOT EXISTS doc_seq_sh;
SELECT setval('doc_seq_sh', COALESCE((SELECT MAX(CAST(SUBSTRING("number" FROM '[0-9]+$') AS BIGINT)) FROM "shipments"), 0) + 1, false);
CREATE SEQUENCE IF NOT EXISTS doc_seq_inv;
SELECT setval('doc_seq_inv', COALESCE((SELECT MAX(CAST(SUBSTRING("number" FROM '[0-9]+$') AS BIGINT)) FROM "invoices"), 0) + 1, false);
CREATE SEQUENCE IF NOT EXISTS doc_seq_adj;
SELECT setval('doc_seq_adj', COALESCE((SELECT MAX(CAST(SUBSTRING("number" FROM '[0-9]+$') AS BIGINT)) FROM "stock_adjustments"), 0) + 1, false);
CREATE SEQUENCE IF NOT EXISTS doc_seq_trf;
SELECT setval('doc_seq_trf', COALESCE((SELECT MAX(CAST(SUBSTRING("number" FROM '[0-9]+$') AS BIGINT)) FROM "stock_transfers"), 0) + 1, false);
