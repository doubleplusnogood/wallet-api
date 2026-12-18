import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { GraphQLError } from 'graphql';
import { Prisma } from '../generated/prisma/client.js';
import { money, MONEY_REGEX } from '../common/money.js';

@Injectable()
export class AccountsService {
  constructor(private readonly prisma: PrismaService) {}

  async deposit(accountId: number, amountStr: string) {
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

    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
    });
    if (!account) {
      throw new GraphQLError(`Account ${accountId} not found`, {
        extensions: { code: 'NOT_FOUND' },
      });
    }

    const transaction = await this.prisma.transaction.create({
      data: {
        accountToId: accountId,
        amount,
        status: 'COMPLETED',
        createdAt: new Date(),
      },
    });

    return {
      ...transaction,
      amount: money(transaction.amount),
    };
  }
}
