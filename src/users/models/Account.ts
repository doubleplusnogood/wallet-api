import { Field, ObjectType } from '@nestjs/graphql';
import { TransactionModel } from './Transaction.js';

@ObjectType('Account')
export class AccountModel {
  @Field()
  currency!: string;

  @Field()
  balance!: string;

  @Field()
  available!: string;

  @Field(() => [TransactionModel])
  transactions!: TransactionModel[];
}
