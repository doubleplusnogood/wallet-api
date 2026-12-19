import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { GraphQLError } from 'graphql';
import { Prisma } from '../generated/prisma/client.js';
import { money, MONEY_REGEX } from '../common/money.js';
import { getAccountFunds } from '../common/getAccountFunds.js';

const getDecimalAmount = (amountStr: string) => {
  if (!MONEY_REGEX.test(amountStr)) {
    throw new GraphQLError(
      'Amount must be positive, no leading zeros, 2 decimals at most',
      { extensions: { code: 'BAD_USER_INPUT' } },
    );
  }

  const amount = new Prisma.Decimal(amountStr);
  if (amount.isZero()) {
    throw new GraphQLError('Amount must be positive', {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }

  return amount;
};

interface LockedAccount {
  id: number;
  currency: string;
}

// FOR KEY SHARE lock so that nobody can delete an account
// while we deposit money to it.
const lockAccountForDeposit = async (
  dbTransaction: Prisma.TransactionClient,
  accountId: number,
): Promise<LockedAccount> => {
  const rows = await dbTransaction.$queryRaw<
    LockedAccount[]
  >`SELECT id, currency FROM accounts WHERE id = ${accountId} FOR KEY SHARE`;
  if (rows.length === 0) {
    throw new GraphQLError(`Account ${accountId} not found`, {
      extensions: { code: 'NOT_FOUND' },
    });
  }

  return rows[0];
};

// We need to calculate available funds for account before withdrawing,
// so everybody who can reduce available funds for account should wait.
// FOR NO KEY UPDATE instead of FOR UPDATE to not block deposits.
const lockAccountForWithdraw = async (
  dbTransaction: Prisma.TransactionClient,
  accountId: number,
): Promise<LockedAccount> => {
  const rows = await dbTransaction.$queryRaw<
    LockedAccount[]
  >`SELECT id, currency FROM accounts WHERE id = ${accountId} FOR NO KEY UPDATE`;
  if (rows.length === 0) {
    throw new GraphQLError(`Account ${accountId} not found`, {
      extensions: { code: 'NOT_FOUND' },
    });
  }
  return rows[0];
};

const assertAccountFunds = async (
  dbTransaction: Prisma.TransactionClient,
  accountId: number,
  amount: Prisma.Decimal,
) => {
  const account = await dbTransaction.account.findUniqueOrThrow({
    where: { id: accountId },
    select: {
      incoming: {
        where: { status: 'COMPLETED' },
        select: { amount: true, status: true },
      },
      outgoing: {
        select: {
          id: true,
          amount: true,
          status: true,
          parentId: true,
        },
      },
    },
  });

  const { available } = getAccountFunds(account.incoming, account.outgoing);

  if (available.lessThan(amount)) {
    throw new GraphQLError(
      `Account ${accountId} insufficient funds: available ${money(available)}, requested ${money(amount)}`,
      { extensions: { code: 'INSUFFICIENT_FUNDS' } },
    );
  }

  return account;
};

@Injectable()
export class AccountsService {
  constructor(private readonly prisma: PrismaService) {}

  async deposit(accountId: number, amountStr: string) {
    const amount = getDecimalAmount(amountStr);

    const transaction = await this.prisma.$transaction(
      async (dbTransaction) => {
        await lockAccountForDeposit(dbTransaction, accountId);

        return dbTransaction.transaction.create({
          data: {
            accountToId: accountId,
            amount,
            status: 'COMPLETED',
            createdAt: new Date(),
          },
        });
      },
    );

    return {
      ...transaction,
      amount: money(transaction.amount),
    };
  }

  async withdraw(accountId: number, amountStr: string) {
    const amount = getDecimalAmount(amountStr);

    const transaction = await this.prisma.$transaction(
      async (dbTransaction) => {
        await lockAccountForWithdraw(dbTransaction, accountId);
        await assertAccountFunds(dbTransaction, accountId, amount);

        return dbTransaction.transaction.create({
          data: {
            accountFromId: accountId,
            amount,
            status: 'COMPLETED',
            createdAt: new Date(),
          },
        });
      },
    );

    return {
      ...transaction,
      amount: money(transaction.amount),
    };
  }

  async transfer(
    accountFromId: number,
    accountToId: number,
    amountStr: string,
  ) {
    if (accountFromId === accountToId) {
      throw new GraphQLError(
        `accountFromId and accountToId should be different`,
        {
          extensions: { code: 'BAD_USER_INPUT' },
        },
      );
    }

    const amount = getDecimalAmount(amountStr);

    const transaction = await this.prisma.$transaction(
      async (dbTransaction) => {
        const accountFrom = await lockAccountForWithdraw(
          dbTransaction,
          accountFromId,
        );
        const accountTo = await lockAccountForDeposit(
          dbTransaction,
          accountToId,
        );

        if (accountFrom.currency !== accountTo.currency) {
          throw new GraphQLError(
            `Different currencies: ${accountFromId} - ${accountFrom.currency}, ${accountToId} - ${accountTo.currency}`,
            {
              extensions: { code: 'CURRENCY_MISMATCH' },
            },
          );
        }

        await assertAccountFunds(dbTransaction, accountFromId, amount);

        return dbTransaction.transaction.create({
          data: {
            accountFromId,
            accountToId,
            amount,
            status: 'COMPLETED',
            createdAt: new Date(),
          },
        });
      },
    );

    return {
      ...transaction,
      amount: money(transaction.amount),
    };
  }
}
