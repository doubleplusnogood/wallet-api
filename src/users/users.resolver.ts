import { Args, Query, Resolver } from '@nestjs/graphql';
import { UserModel } from './models/User.js';

@Resolver()
export class UsersResolver {
  @Query(() => UserModel, { name: 'user', nullable: true })
  findUser(@Args('name') name: string): UserModel | null {
    if (name !== 'Alice') return null;

    return {
      name: 'Alice',
      accounts: [
        {
          currency: 'USD',
          balance: '10.00',
          available: '8.00',
          transactions: [
            {
              amount: '2.00',
              createdAt: new Date(),
            },
          ],
        },
      ],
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
  }
}
