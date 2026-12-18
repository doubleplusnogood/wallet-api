import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class AccountsService {
  constructor(private readonly prisma: PrismaService) {}

  deposit(id: number, amount: string) {
    console.log({ id, amount });
    return;
  }
}
