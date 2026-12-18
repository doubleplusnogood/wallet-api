import { ObjectType, Field, Int } from '@nestjs/graphql';

@ObjectType('Transaction')
export class TransactionModel {
  @Field(() => Int)
  id!: number;

  @Field(() => Int, { nullable: true })
  accountToId!: number | null;

  @Field(() => Int, { nullable: true })
  accountFromId!: number | null;

  @Field(() => Int, { nullable: true })
  parentId!: number | null;

  @Field()
  amount!: string;

  @Field()
  status!: string;

  @Field()
  createdAt!: Date;
}
