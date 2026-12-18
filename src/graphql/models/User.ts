import { ObjectType, Field } from '@nestjs/graphql';
import { GQLMonthlyStat } from './MonthlyStat.js';
import { GQLAccount } from './Account.js';

@ObjectType('User')
export class GQLUser {
  @Field()
  name!: string;

  @Field(() => [GQLAccount])
  accounts!: GQLAccount[];

  @Field(() => [GQLMonthlyStat])
  monthlyStats!: GQLMonthlyStat[];
}
