import { Args, Int, Mutation, Resolver } from '@nestjs/graphql';
import { AccountsService } from './accounts.service.js';
import { GQLTransaction } from '../graphql/models/Transaction.js';

@Resolver()
export class AccountsResolver {
  constructor(private readonly accountsService: AccountsService) {}

  @Mutation(() => GQLTransaction)
  deposit(
    @Args('accountId', { type: () => Int }) accountId: number,
    @Args('amount') amount: string,
  ): Promise<GQLTransaction> {
    return this.accountsService.deposit(accountId, amount);
  }

  @Mutation(() => GQLTransaction)
  withdraw(
    @Args('accountId', { type: () => Int }) accountId: number,
    @Args('amount') amount: string,
  ): Promise<GQLTransaction> {
    return this.accountsService.withdraw(accountId, amount);
  }

  @Mutation(() => GQLTransaction)
  transfer(
    @Args('accountFromId', { type: () => Int }) accountFromId: number,
    @Args('accountToId', { type: () => Int }) accountToId: number,
    @Args('amount') amount: string,
  ): Promise<GQLTransaction> {
    return this.accountsService.transfer(accountFromId, accountToId, amount);
  }
}
