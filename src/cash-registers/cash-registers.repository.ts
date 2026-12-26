import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CashRegisterStatus,
  OrderStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { CashRegisterQueryDto } from './dto/cash-register-query.dto';
import type {
  CashRegisterEntity,
  PaymentMethodTotal,
} from './dto/cash-register-response.dto';

const REGISTER_SELECT = {
  id: true,
  openedById: true,
  closedById: true,
  openedAt: true,
  closedAt: true,
  openingAmount: true,
  actualCash: true,
  status: true,
  notes: true,
} as const;

@Injectable()
export class CashRegisterRepository {
  constructor(private readonly prisma: PrismaService) { }

  async findMany(
    query: CashRegisterQueryDto,
  ): Promise<{ items: CashRegisterEntity[]; total: number }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.CashRegisterWhereInput = query.status
      ? { status: query.status }
      : {};

    const [items, total] = await Promise.all([
      this.prisma.cashRegister.findMany({
        where,
        orderBy: [{ openedAt: 'desc' }, { id: 'asc' }],
        skip,
        take: limit,
        select: REGISTER_SELECT,
      }),
      this.prisma.cashRegister.count({ where }),
    ]);

    return { items, total };
  }

  findById(id: string): Promise<CashRegisterEntity | null> {
    return this.prisma.cashRegister.findUnique({
      where: { id },
      select: REGISTER_SELECT,
    });
  }

  findOpen(): Promise<CashRegisterEntity | null> {
    return this.prisma.cashRegister.findFirst({
      where: { status: CashRegisterStatus.OPEN },
      select: REGISTER_SELECT,
    });
  }

  async getSalesTotalsByPaymentMethod(
    cashRegisterId: string,
  ): Promise<PaymentMethodTotal[]> {
    const rows = await this.prisma.order.groupBy({
      by: ['paymentMethod'],
      where: {
        cashRegisterId,
        status: { in: [OrderStatus.CONFIRMED, OrderStatus.DELIVERED] },
      },
      _sum: { totalAmount: true },
      _count: { _all: true },
    });

    return rows.map((row) => ({
      paymentMethod: row.paymentMethod,
      amount: row._sum.totalAmount ?? new Prisma.Decimal(0),
      count: row._count._all,
    }));
  }

  createOpen(data: {
    openedById: string;
    openingAmount: number;
    notes?: string;
  }): Promise<CashRegisterEntity> {
    return this.prisma.cashRegister.create({
      data: {
        openedById: data.openedById,
        openingAmount: data.openingAmount,
        notes: data.notes,
        status: CashRegisterStatus.OPEN,
      },
      select: REGISTER_SELECT,
    });
  }

  closeRegister(params: {
    id: string;
    closedById: string;
    actualCash: number;
    closingNotes?: string;
  }): Promise<CashRegisterEntity> {
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{ id: string; status: CashRegisterStatus; notes: string | null }>
      >`
        SELECT "id", "status", "notes"
        FROM "cash_registers"
        WHERE "id" = ${params.id}::uuid
        FOR UPDATE
      `;

      const locked = rows[0];
      if (!locked) {
        throw new NotFoundException('Cash register not found');
      }

      if (locked.status !== CashRegisterStatus.OPEN) {
        throw new ConflictException('Cash register is already closed');
      }

      const mergedNotes = params.closingNotes
        ? locked.notes
          ? `${locked.notes}\n[CLOSE] ${params.closingNotes}`
          : params.closingNotes
        : locked.notes;

      return tx.cashRegister.update({
        where: { id: params.id },
        data: {
          status: CashRegisterStatus.CLOSED,
          closedById: params.closedById,
          closedAt: new Date(),
          actualCash: params.actualCash,
          notes: mergedNotes,
        },
        select: REGISTER_SELECT,
      });
    });
  }
}
