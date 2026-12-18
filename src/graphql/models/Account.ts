import { Field, ObjectType } from '@nestjs/graphql';
import { AccountTransactionModel } from './AccountTransaction.js';

@ObjectType('Account')
export class AccountModel {
  @Field()
  currency!: string;

  @Field()
  balance!: string;

  @Field()
  available!: string;

  @Field(() => [AccountTransactionModel])
  transactions!: AccountTransactionModel[];
}
