import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Account, Prisma } from '../generated/prisma/client.js';
import { AccountModel } from '../graphql/models/Account.js';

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

const dateFormatter = new Intl.DateTimeFormat('en', {
  timeZone: 'UTC',
  year: 'numeric',
  month: '2-digit',
});

const dateYYYYMM = (d: Date) => {
  const parts = dateFormatter.formatToParts(d);
  const year = parts.find((part) => part.type === 'year');
  const month = parts.find((part) => part.type === 'month');

  if (!year || !month) {
    throw new Error(`dateYYYYMM: Cannot format ${d.toISOString()}`);
  }

  return `${year.value}-${month.value}`;
};

interface MonthlyStat {
  month: string;
  currency: string;
  income: Prisma.Decimal;
  expense: Prisma.Decimal;
  count: number;
}

type UserWithAccounts = Prisma.UserGetPayload<{
  include: {
    accounts: {
      include: {
        incoming: true;
        outgoing: true;
      };
    };
  };
}>;

const getResponseMonthlyStatModel = (user: UserWithAccounts) => {
  const accountIdsMap = new Map<Account['id'], Account['currency']>();
  user.accounts.forEach((account) => {
    accountIdsMap.set(account.id, account.currency);
  });

  const monthlyStatsMap = new Map<string, MonthlyStat>();
  user.accounts.forEach((account) => {
    account.incoming
      .filter((transaction) => transaction.status === 'COMPLETED')
      .forEach((transaction) => {
        // transaction between user's own accounts, don't count as income
        if (
          transaction.accountFromId !== null &&
          accountIdsMap.has(transaction.accountFromId)
        ) {
          return;
        }

        const month = dateYYYYMM(transaction.createdAt);
        const mapKey = `${month}|${account.currency}`;

        if (!monthlyStatsMap.has(mapKey)) {
          monthlyStatsMap.set(mapKey, {
            month,
            currency: account.currency,
            income: new Prisma.Decimal(0),
            expense: new Prisma.Decimal(0),
            count: 0,
          });
        }

        const monthlyStat = monthlyStatsMap.get(mapKey)!;
        monthlyStat.income = monthlyStat.income.plus(transaction.amount);
        monthlyStat.count += 1;
      });

    account.outgoing
      .filter((transaction) => transaction.status === 'COMPLETED')
      .forEach((transaction) => {
        // transaction between user's own accounts, don't count as expense
        if (
          transaction.accountToId !== null &&
          accountIdsMap.has(transaction.accountToId)
        ) {
          return;
        }

        const month = dateYYYYMM(transaction.createdAt);
        const mapKey = `${month}|${account.currency}`;

        if (!monthlyStatsMap.has(mapKey)) {
          monthlyStatsMap.set(mapKey, {
            month,
            currency: account.currency,
            income: new Prisma.Decimal(0),
            expense: new Prisma.Decimal(0),
            count: 0,
          });
        }

        const monthlyStat = monthlyStatsMap.get(mapKey)!;
        monthlyStat.expense = monthlyStat.expense.plus(transaction.amount);
        monthlyStat.count += 1;
      });
  });

  const monthlyStatsArray = [...monthlyStatsMap.values()];
  const resultArray = monthlyStatsArray.map((stat) => ({
    ...stat,
    income: money(stat.income),
    expense: money(stat.expense),
  }));
  return resultArray.toSorted(
    (a, b) =>
      a.month.localeCompare(b.month) || a.currency.localeCompare(b.currency),
  );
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
      monthlyStats: getResponseMonthlyStatModel(user),
    };

    return result;
  }
}
