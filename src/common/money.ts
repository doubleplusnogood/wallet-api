import { Prisma } from '../generated/prisma/client.js';

// String representation of DECIMAL(18,2)
export const MONEY_REGEX = /^\d{1,16}(\.\d{1,2})?$/;

export const money = (v: Prisma.Decimal) => v.toFixed(2);
