-- Az ismételten elküldött utalás (időtúllépés, dupla kattintás) ne terheljen kétszer.
ALTER TABLE transactions ADD COLUMN idempotency_key varchar(64);
CREATE UNIQUE INDEX uq_transactions_idempotency ON transactions (from_account_id, idempotency_key);
CREATE INDEX idx_transactions_from ON transactions (from_account_id, date DESC);
CREATE INDEX idx_transactions_to ON transactions (to_account_id, date DESC);

-- Utolsó védvonal: alkalmazáshiba sem viheti a számlát a hitelkeret alá.
ALTER TABLE accounts ADD CONSTRAINT accounts_balance_within_limit
    CHECK (balance + coalesce(overdraft_limit, 0) >= 0);

-- A számlaszám eddig a sorok számából készült, ami párhuzamos nyitásnál ütközött.
CREATE SEQUENCE account_suffix_seq START WITH 1000;
