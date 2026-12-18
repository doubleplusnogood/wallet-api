import { ObjectType, Field } from '@nestjs/graphql';

@ObjectType('Transaction')
export class TransactionModel {
  @Field()
  amount!: string;

  @Field()
  createdAt!: Date;
}
