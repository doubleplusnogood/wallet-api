import { ObjectType, Field } from '@nestjs/graphql';

@ObjectType('AccountTransaction')
export class GQLAccountTransaction {
  @Field()
  amount!: string;

  @Field()
  createdAt!: Date;
}
