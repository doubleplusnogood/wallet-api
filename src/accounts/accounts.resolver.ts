import { Args, Mutation, Resolver } from '@nestjs/graphql';
import { AccountsService } from './accounts.service.js';
import { AccountModel } from '../graphql/models/Account.js';

@Resolver()
export class AccountsResolver {
  constructor(private readonly accountsService: AccountsService) {}

  @Mutation(() => AccountModel)
  deposit(
    @Args('accountId') accountId: number,
    @Args('amount') amount: string,
  ) {
    return this.accountsService.deposit(accountId, amount);
  }
}
