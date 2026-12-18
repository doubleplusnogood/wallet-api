import { Field, ObjectType } from '@nestjs/graphql';
import { GQLAccountTransaction } from './AccountTransaction.js';

@ObjectType('Account')
export class GQLAccount {
  @Field()
  currency!: string;

  @Field()
  balance!: string;

  @Field()
  available!: string;

  @Field(() => [GQLAccountTransaction])
  transactions!: GQLAccountTransaction[];
}
