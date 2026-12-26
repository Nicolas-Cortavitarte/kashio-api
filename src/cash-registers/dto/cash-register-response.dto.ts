import { ApiProperty } from '@nestjs/swagger';
import {
  CashRegisterStatus,
  PaymentMethod,
  Prisma,
  type CashRegister,
} from '@prisma/client';
import { PaginationMetaDto } from '../../common/dto/pagination-meta.dto';

export type CashRegisterEntity = Pick<
  CashRegister,
  | 'id'
  | 'openedById'
  | 'closedById'
  | 'openedAt'
  | 'closedAt'
  | 'openingAmount'
  | 'actualCash'
  | 'status'
  | 'notes'
>;

export interface PaymentMethodTotal {
  paymentMethod: PaymentMethod;
  amount: Prisma.Decimal;
  count: number;
}

export class CashRegisterSummaryDto {
  @ApiProperty({ example: 350.0 })
  cashSales: number;

  @ApiProperty({ example: 520.5 })
  yapeSales: number;

  @ApiProperty({ example: 180.0 })
  plinSales: number;

  @ApiProperty({ example: 0 })
  bankTransferSales: number;

  @ApiProperty({ example: 299.9 })
  posSales: number;

  @ApiProperty({ example: 1350.4 })
  totalSales: number;

  @ApiProperty({ example: 8 })
  ordersCount: number;

  @ApiProperty({ example: 500.0 })
  expectedCash: number;

  @ApiProperty({ example: 0, nullable: true })
  difference: number | null;
}

export class CashRegisterResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440050' })
  id: string;

  @ApiProperty({ example: '11111111-1111-4111-8111-111111111111' })
  openedById: string;

  @ApiProperty({ example: null, nullable: true })
  closedById: string | null;

  @ApiProperty({ example: '2026-12-26T14:00:00.000Z' })
  openedAt: Date;

  @ApiProperty({ example: null, nullable: true })
  closedAt: Date | null;

  @ApiProperty({ example: 150.0 })
  openingAmount: number;

  @ApiProperty({ example: null, nullable: true })
  actualCash: number | null;

  @ApiProperty({ enum: CashRegisterStatus, example: CashRegisterStatus.OPEN })
  status: CashRegisterStatus;

  @ApiProperty({ example: 'Morning shift float', nullable: true })
  notes: string | null;

  static fromEntity(register: CashRegisterEntity): CashRegisterResponseDto {
    const dto = new CashRegisterResponseDto();
    dto.id = register.id;
    dto.openedById = register.openedById;
    dto.closedById = register.closedById;
    dto.openedAt = register.openedAt;
    dto.closedAt = register.closedAt;
    dto.openingAmount = register.openingAmount.toNumber();
    dto.actualCash = register.actualCash
      ? register.actualCash.toNumber()
      : null;
    dto.status = register.status;
    dto.notes = register.notes;
    return dto;
  }
}

export class CashRegisterDetailResponseDto extends CashRegisterResponseDto {
  @ApiProperty({ type: CashRegisterSummaryDto })
  summary: CashRegisterSummaryDto;

  static fromEntityWithSummary(
    register: CashRegisterEntity,
    totals: PaymentMethodTotal[],
  ): CashRegisterDetailResponseDto {
    const dto = new CashRegisterDetailResponseDto();
    Object.assign(dto, CashRegisterResponseDto.fromEntity(register));

    const zero = new Prisma.Decimal(0);
    const byMethod = new Map<PaymentMethod, Prisma.Decimal>();
    let totalSales = zero;
    let ordersCount = 0;

    for (const row of totals) {
      byMethod.set(row.paymentMethod, row.amount);
      totalSales = totalSales.plus(row.amount);
      ordersCount += row.count;
    }

    const cashSales = byMethod.get(PaymentMethod.CASH) ?? zero;
    const expectedCash = register.openingAmount.plus(cashSales);
    const difference = register.actualCash
      ? register.actualCash.minus(expectedCash).toDecimalPlaces(2).toNumber()
      : null;

    dto.summary = {
      cashSales: cashSales.toDecimalPlaces(2).toNumber(),
      yapeSales: (byMethod.get(PaymentMethod.YAPE) ?? zero)
        .toDecimalPlaces(2)
        .toNumber(),
      plinSales: (byMethod.get(PaymentMethod.PLIN) ?? zero)
        .toDecimalPlaces(2)
        .toNumber(),
      bankTransferSales: (byMethod.get(PaymentMethod.BANK_TRANSFER) ?? zero)
        .toDecimalPlaces(2)
        .toNumber(),
      posSales: (byMethod.get(PaymentMethod.POS) ?? zero)
        .toDecimalPlaces(2)
        .toNumber(),
      totalSales: totalSales.toDecimalPlaces(2).toNumber(),
      ordersCount,
      expectedCash: expectedCash.toDecimalPlaces(2).toNumber(),
      difference,
    };

    return dto;
  }
}

export class PaginatedCashRegistersResponseDto {
  @ApiProperty({ type: CashRegisterResponseDto, isArray: true })
  data: CashRegisterResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}
