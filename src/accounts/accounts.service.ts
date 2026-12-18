import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { GraphQLError } from 'graphql';
import { Prisma } from '../generated/prisma/client.js';
import { money, MONEY_REGEX } from '../common/money.js';
import { getAccountFunds } from '../common/getAccountFunds.js';

const getDecimalAmount = (amountStr: string) => {
  if (!MONEY_REGEX.test(amountStr)) {
    throw new GraphQLError(
      'Amount must positive, no leading zeros, 2 decimals at most',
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

@Injectable()
export class AccountsService {
  constructor(private readonly prisma: PrismaService) {}

  async deposit(accountId: number, amountStr: string) {
    const amount = getDecimalAmount(amountStr);

    const transaction = await this.prisma.$transaction(
      async (dbTransaction) => {
        // FOR KEY SHARE lock so that nobody can delete an account
        // while we deposit money to it.
        const rows = await dbTransaction.$queryRaw<
          { id: number }[]
        >`SELECT id FROM accounts WHERE id = ${accountId} FOR KEY SHARE`;
        if (rows.length === 0) {
          throw new GraphQLError(`Account ${accountId} not found`, {
            extensions: { code: 'NOT_FOUND' },
          });
        }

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
        // We need to calculate available funds for account before withdrawing,
        // so everybody who can reduce available funds for account should wait.
        // FOR NO KEY UPDATE instead of FOR UPDATE to not block deposits.
        const rows = await dbTransaction.$queryRaw<
          { id: number }[]
        >`SELECT id FROM accounts WHERE id = ${accountId} FOR NO KEY UPDATE`;
        if (rows.length === 0) {
          throw new GraphQLError(`Account ${accountId} not found`, {
            extensions: { code: 'NOT_FOUND' },
          });
        }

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

        const { available } = getAccountFunds(
          account.incoming,
          account.outgoing,
        );

        if (available.lessThan(amount)) {
          throw new GraphQLError(
            `Account ${accountId} insufficient funds: available ${money(available)}, requested ${money(amount)}`,
            { extensions: { code: 'INSUFFICIENT_FUNDS' } },
          );
        }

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
        // We need to calculate available funds for account before withdrawing,
        // so everybody who can reduce available funds for account should wait.
        // FOR NO KEY UPDATE instead of FOR UPDATE to not block deposits.
        const accountsFrom = await dbTransaction.$queryRaw<
          { id: number; currency: string }[]
        >`SELECT id, currency FROM accounts WHERE id = ${accountFromId} FOR NO KEY UPDATE`;
        if (accountsFrom.length === 0) {
          throw new GraphQLError(`Account ${accountFromId} not found`, {
            extensions: { code: 'NOT_FOUND' },
          });
        }

        // FOR KEY SHARE lock so that nobody can delete an account
        // while we deposit money to it.
        const accountsTo = await dbTransaction.$queryRaw<
          { id: number; currency: string }[]
        >`SELECT id, currency FROM accounts WHERE id = ${accountToId} FOR KEY SHARE`;
        if (accountsTo.length === 0) {
          throw new GraphQLError(`Account ${accountToId} not found`, {
            extensions: { code: 'NOT_FOUND' },
          });
        }

        if (accountsFrom[0].currency !== accountsTo[0].currency) {
          throw new GraphQLError(
            `Different currencies: ${accountFromId} - ${accountsFrom[0].currency}, ${accountToId} - ${accountsTo[0].currency}`,
            {
              extensions: { code: 'CURRENCY_MISMATCH' },
            },
          );
        }

        const accountFrom = await dbTransaction.account.findUniqueOrThrow({
          where: { id: accountFromId },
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

        const { available } = getAccountFunds(
          accountFrom.incoming,
          accountFrom.outgoing,
        );

        if (available.lessThan(amount)) {
          throw new GraphQLError(
            `Account ${accountFromId} insufficient funds: available ${money(available)}, requested ${money(amount)}`,
            { extensions: { code: 'INSUFFICIENT_FUNDS' } },
          );
        }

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
