import { ObjectType, Field } from '@nestjs/graphql';

@ObjectType('AccountTransaction')
export class AccountTransactionModel {
  @Field()
  amount!: string;

  @Field()
  createdAt!: Date;
}
