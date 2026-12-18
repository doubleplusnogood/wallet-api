import { Args, Query, Resolver } from '@nestjs/graphql';
import { UserModel } from '../graphql/models/User.js';
import { UsersService } from './users.service.js';

@Resolver()
export class UsersResolver {
  constructor(private readonly usersService: UsersService) {}

  @Query(() => UserModel, { name: 'user', nullable: true })
  async findUser(@Args('name') name: string): Promise<UserModel | null> {
    return this.usersService.findByName(name);
  }
}
