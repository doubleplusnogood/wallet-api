import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { GraphQLError } from 'graphql';
import { Account, Prisma } from '../generated/prisma/client.js';
import { money, MONEY_REGEX } from '../common/money.js';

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

// Puts FOR NO KEY UPDATE lock
const startAccountDeposit = async (
  dbTransaction: Prisma.TransactionClient,
  accountId: number,
  amount: Prisma.Decimal,
): Promise<void> => {
  const accounts = await dbTransaction.$queryRaw<
    Pick<Account, 'id'>[]
  >`UPDATE accounts
  SET balance = balance + ${amount}
  WHERE id = ${accountId}
  RETURNING id`;

  if (accounts.length === 0) {
    throw new GraphQLError(`Account ${accountId} not found`, {
      extensions: { code: 'NOT_FOUND' },
    });
  }
};

// Puts FOR NO KEY UPDATE lock.
// We need to calculate available funds for account before withdrawing,
// so everybody who can reduce available funds for account should wait.
const startAccountWithdraw = async (
  dbTransaction: Prisma.TransactionClient,
  accountId: number,
  amount: Prisma.Decimal,
): Promise<void> => {
  const found = await dbTransaction.$queryRaw<
    Pick<Account, 'id'>[]
  >`UPDATE accounts
  SET balance = balance - ${amount}
  WHERE id = ${accountId} AND balance - held >= ${amount}
  RETURNING id`;

  if (found.length === 0) {
    const accountExists = await dbTransaction.account.findFirst({
      where: { id: accountId },
      select: { id: true, balance: true, held: true },
    });
    if (!accountExists) {
      throw new GraphQLError(`Account ${accountId} not found`, {
        extensions: { code: 'NOT_FOUND' },
      });
    }

    const available = accountExists.balance.minus(accountExists.held);
    throw new GraphQLError(
      `Account ${accountId} insufficient funds: available ${money(available)}, requested ${money(amount)}`,
      { extensions: { code: 'INSUFFICIENT_FUNDS' } },
    );
  }
};

// Puts FOR NO KEY UPDATE lock to both accounts,
// "ORDER BY id" avoids deadlocks by locking lower id first.
const lockAccountsForTransfer = async (
  dbTransaction: Prisma.TransactionClient,
  accountFromId: number,
  accountToId: number,
): Promise<void> => {
  const found = await dbTransaction.$queryRaw<
    Pick<Account, 'id' | 'currency'>[]
  >`SELECT id, currency
  FROM accounts WHERE id IN (${accountFromId}, ${accountToId})
  ORDER BY id
  FOR NO KEY UPDATE`;

  const foundIds = found.map((account) => account.id);
  if (!foundIds.includes(accountFromId)) {
    throw new GraphQLError(`Account ${accountFromId} not found`, {
      extensions: { code: 'NOT_FOUND' },
    });
  }
  if (!foundIds.includes(accountToId)) {
    throw new GraphQLError(`Account ${accountToId} not found`, {
      extensions: { code: 'NOT_FOUND' },
    });
  }

  if (found[0].currency !== found[1].currency) {
    throw new GraphQLError(
      `Different currencies: ${found[0].id} - ${found[0].currency}, ${found[1].id} - ${found[1].currency}`,
      { extensions: { code: 'CURRENCY_MISMATCH' } },
    );
  }
};

@Injectable()
export class AccountsService {
  constructor(private readonly prisma: PrismaService) {}

  async deposit(accountId: number, amountStr: string) {
    const amount = getDecimalAmount(amountStr);

    const transaction = await this.prisma.$transaction(
      async (dbTransaction) => {
        await startAccountDeposit(dbTransaction, accountId, amount);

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
        await startAccountWithdraw(dbTransaction, accountId, amount);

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
        { extensions: { code: 'BAD_USER_INPUT' } },
      );
    }

    const amount = getDecimalAmount(amountStr);

    const transaction = await this.prisma.$transaction(
      async (dbTransaction) => {
        await lockAccountsForTransfer(
          dbTransaction,
          accountFromId,
          accountToId,
        );
        await startAccountWithdraw(dbTransaction, accountFromId, amount);
        await startAccountDeposit(dbTransaction, accountToId, amount);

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
