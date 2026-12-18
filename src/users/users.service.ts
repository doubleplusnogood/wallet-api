import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { AccountModel } from './models/Account.js';

type AccountWithTransactions = Prisma.AccountGetPayload<{
  include: { incoming: true; outgoing: true };
}>;

const money = (v: Prisma.Decimal) => v.toFixed(2);

const sumTransactionAmounts = (transactions: { amount: Prisma.Decimal }[]) =>
  transactions.reduce(
    (prev, cur) => prev.plus(cur.amount),
    new Prisma.Decimal(0),
  );

const getResponseAccountModel = (
  account: AccountWithTransactions,
): AccountModel => {
  const incomingCompleted = account.incoming.filter(
    (transaction) => transaction.status === 'COMPLETED',
  );
  const incomingCompletedSum = sumTransactionAmounts(incomingCompleted);

  const outgoingCompleted = account.outgoing.filter(
    (transaction) => transaction.status === 'COMPLETED',
  );
  const outgoingCompletedSum = sumTransactionAmounts(outgoingCompleted);
  const balance = incomingCompletedSum.minus(outgoingCompletedSum);

  const outgoingHeld = account.outgoing.filter(
    (transaction) => transaction.status === 'HELD',
  );
  const outgoingParentsIds = account.outgoing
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

  const incomingTransactions = incomingCompleted.map((transaction) => ({
    amount: money(transaction.amount),
    createdAt: transaction.createdAt,
  }));
  const outgoingTransactions = outgoingCompleted.map((transaction) => ({
    amount: `-${money(transaction.amount)}`,
    createdAt: transaction.createdAt,
  }));

  return {
    currency: account.currency,
    balance: money(balance),
    available: money(available),
    transactions: incomingTransactions
      .concat(outgoingTransactions)
      .toSorted((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
  };
};

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findByName(name: string) {
    const res = await this.prisma.user.findMany({
      where: { name },
      include: {
        accounts: {
          include: {
            outgoing: true,
            incoming: true,
          },
        },
      },
      take: 2,
    });

    if (res.length === 0) {
      return null;
    }

    if (res.length > 1) {
      throw new Error('Ambiguous name, 2 or more users found');
    }

    const user = res[0];

    const result = {
      name: user.name,
      accounts: user.accounts.map((account) =>
        getResponseAccountModel(account),
      ),
      // todo
      monthlyStats: [
        {
          month: '2026-10',
          income: '50.05',
          expense: '20.00',
          count: 23,
          currency: 'USD',
        },
      ],
    };

    return result;
  }
}
