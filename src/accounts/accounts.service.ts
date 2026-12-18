import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { GraphQLError } from 'graphql';
import { Prisma } from '../generated/prisma/client.js';
import { money, MONEY_REGEX } from '../common/money.js';

const getDecimalAmount = (amountStr: string) => {
  if (!MONEY_REGEX.test(amountStr)) {
    throw new GraphQLError(
      'Amount must be a string with at most 2 decimals, positive',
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
        // while we deposit money to it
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
}
