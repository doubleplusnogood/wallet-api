-- AlterTable
ALTER TABLE "accounts"
ADD COLUMN "balance" DECIMAL(18,2) NOT NULL DEFAULT 0,
ADD COLUMN "held" DECIMAL(18,2) NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "accounts_user_id_idx" ON "accounts"("user_id");

-- CreateIndex
CREATE INDEX "transactions_account_from_idx" ON "transactions"("account_from");

-- CreateIndex
CREATE INDEX "transactions_account_to_idx" ON "transactions"("account_to");

-- CreateIndex
CREATE INDEX "transactions_parent_id_idx" ON "transactions"("parent_id");

WITH incoming_completed AS (
    SELECT
        account_to AS account_id,
        SUM(amount) AS total
    FROM transactions
    WHERE account_to IS NOT NULL AND status = 'COMPLETED'
    GROUP BY account_to
),
outgoing_completed AS (
    SELECT
        account_from AS account_id,
        SUM(amount) AS total
    FROM transactions
    WHERE account_from IS NOT NULL AND status = 'COMPLETED'
    GROUP BY account_from
),
account_balances AS (
    SELECT
        COALESCE(ic.account_id, oc.account_id) AS account_id,
        COALESCE(ic.total, 0) - COALESCE(oc.total, 0) AS balance
    FROM incoming_completed AS ic
    FULL JOIN outgoing_completed AS oc ON ic.account_id = oc.account_id
)

UPDATE accounts
SET balance = account_balances.balance
FROM account_balances
WHERE account_balances.account_id = accounts.id;

WITH account_helds AS (
    SELECT
        account_from AS account_id,
        SUM(amount) AS held
    FROM transactions AS t
    WHERE
        account_from IS NOT NULL AND
        status = 'HELD' AND
        NOT EXISTS (SELECT 1 FROM transactions WHERE transactions.parent_id = t.id)
    GROUP BY account_from
)

UPDATE accounts
SET held = account_helds.held
FROM account_helds
WHERE account_helds.account_id = accounts.id;
