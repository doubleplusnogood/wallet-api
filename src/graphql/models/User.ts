import { ObjectType, Field } from '@nestjs/graphql';
import { MonthlyStatModel } from './MonthlyStat.js';
import { AccountModel } from './Account.js';

@ObjectType('User')
export class UserModel {
  @Field()
  name!: string;

  @Field(() => [AccountModel])
  accounts!: AccountModel[];

  @Field(() => [MonthlyStatModel])
  monthlyStats!: MonthlyStatModel[];
}
