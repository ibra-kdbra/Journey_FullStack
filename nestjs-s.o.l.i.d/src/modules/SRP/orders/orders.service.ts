import { Injectable, NotFoundException } from '@nestjs/common';
import { Order, Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma.service';

// Prisma's "an operation failed because it depends on one or more records that
// were required but not found" - what connecting to an unknown product raises.
const RECORD_NOT_FOUND = 'P2025';

@Injectable()
export class OrdersService {
  constructor(private prisma: PrismaService) {}

  async submitOrder(data: Prisma.OrderCreateInput): Promise<Order> {
    try {
      return await this.prisma.order.create({ data });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === RECORD_NOT_FOUND
      ) {
        throw new NotFoundException('Product not found');
      }
      throw error;
    }
  }
}
