import { Args, Int, Mutation, Resolver } from '@nestjs/graphql';
import { AccountsService } from './accounts.service.js';
import { TransactionModel } from '../graphql/models/Transaction.js';

@Resolver()
export class AccountsResolver {
  constructor(private readonly accountsService: AccountsService) {}

  @Mutation(() => TransactionModel)
  deposit(
    @Args('accountId', { type: () => Int }) accountId: number,
    @Args('amount') amount: string,
  ): Promise<TransactionModel> {
    return this.accountsService.deposit(accountId, amount);
  }
}
