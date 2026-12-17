import { ObjectType, Field } from '@nestjs/graphql';
import { AccountModel } from './Account.js';
import { MonthlyStatModel } from './MonthlyStat.js';

@ObjectType('User')
export class UserModel {
  @Field()
  name!: string;

  @Field(() => [AccountModel])
  accounts!: AccountModel[];

  @Field(() => [MonthlyStatModel])
  monthlyStats!: MonthlyStatModel[];
}
