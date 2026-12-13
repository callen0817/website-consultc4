-- No-op marker. Its only purpose is to let the migration runner apply the pending
-- 0033_opportunity_review migration, unchanged, in the same transaction.
SELECT 1;