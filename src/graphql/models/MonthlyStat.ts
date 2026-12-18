import { ObjectType, Field, Int } from '@nestjs/graphql';

@ObjectType('MonthlyStat')
export class MonthlyStatModel {
  @Field()
  month!: string;

  @Field()
  income!: string;

  @Field()
  expense!: string;

  @Field(() => Int)
  count!: number;

  // Split by currency is added on top of requirements, because no exchange rates
  // are provided, so it's not possible to calculate income/expense fields with
  // different currencies.
  @Field({
    description: 'Stats are split by currency',
  })
  currency!: string;
}
