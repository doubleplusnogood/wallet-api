import { Prisma, Transaction } from '../generated/prisma/client.js';

const sumTransactionAmounts = (transactions: { amount: Prisma.Decimal }[]) =>
  transactions.reduce(
    (prev, cur) => prev.plus(cur.amount),
    new Prisma.Decimal(0),
  );

type IncomingTransaction = Pick<Transaction, 'amount' | 'status'>;
type OutgoingTransaction = Pick<
  Transaction,
  'id' | 'amount' | 'status' | 'parentId'
>;

export const getAccountFunds = (
  allIncomingTransactions: IncomingTransaction[],
  allOutgoingTransactions: OutgoingTransaction[],
) => {
  const incomingCompleted = allIncomingTransactions.filter(
    (transaction) => transaction.status === 'COMPLETED',
  );
  const incomingCompletedSum = sumTransactionAmounts(incomingCompleted);

  const outgoingCompleted = allOutgoingTransactions.filter(
    (transaction) => transaction.status === 'COMPLETED',
  );
  const outgoingCompletedSum = sumTransactionAmounts(outgoingCompleted);
  const balance = incomingCompletedSum.minus(outgoingCompletedSum);

  const outgoingHeld = allOutgoingTransactions.filter(
    (transaction) => transaction.status === 'HELD',
  );
  const outgoingParentsIds = allOutgoingTransactions
    .filter((transaction) => transaction.parentId !== null)
    .map((transaction) => transaction.parentId);
  const outgoingParentIdsSet = new Set(outgoingParentsIds);
  // Child transaction resolves its "HELD" parent, so outgoingParentIdsSet is
  // list of resolved transactions. We need to exclude them from subtraction.
  const unresolvedOutgoingHeld = outgoingHeld.filter(
    (transaction) => !outgoingParentIdsSet.has(transaction.id),
  );
  const outgoingHeldSum = sumTransactionAmounts(unresolvedOutgoingHeld);
  const available = balance.minus(outgoingHeldSum);

  return {
    balance,
    available,
  };
};
