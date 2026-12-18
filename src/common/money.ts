import { Prisma } from '../generated/prisma/client.js';

// Positive, no leading zeros, 2 decimals at most, fits DECIMAL(18,2)
export const MONEY_REGEX = /^(0|[1-9]\d{0,15})(\.\d{1,2})?$/;

export const money = (v: Prisma.Decimal) => v.toFixed(2);
