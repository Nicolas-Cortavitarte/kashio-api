import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { buildPaginationMeta } from '../common/dto/pagination-meta.dto';
import { CashRegisterRepository } from './cash-registers.repository';
import type { CashRegisterQueryDto } from './dto/cash-register-query.dto';
import type {
  CloseCashRegisterDto,
  OpenCashRegisterDto,
} from './dto/cash-register.dto';
import {
  CashRegisterDetailResponseDto,
  CashRegisterResponseDto,
  type PaginatedCashRegistersResponseDto,
} from './dto/cash-register-response.dto';

@Injectable()
export class CashRegisterService {
  constructor(
    private readonly cashRegisterRepository: CashRegisterRepository,
  ) { }

  async findMany(
    query: CashRegisterQueryDto,
  ): Promise<PaginatedCashRegistersResponseDto> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const { items, total } = await this.cashRegisterRepository.findMany(query);

    return {
      data: items.map((item) => CashRegisterResponseDto.fromEntity(item)),
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async findCurrent(): Promise<CashRegisterDetailResponseDto> {
    const register = await this.cashRegisterRepository.findOpen();
    if (!register) {
      throw new NotFoundException('No open cash register found');
    }

    const totals =
      await this.cashRegisterRepository.getSalesTotalsByPaymentMethod(
        register.id,
      );
    return CashRegisterDetailResponseDto.fromEntityWithSummary(
      register,
      totals,
    );
  }

  async findById(id: string): Promise<CashRegisterDetailResponseDto> {
    const register = await this.cashRegisterRepository.findById(id);
    if (!register) {
      throw new NotFoundException('Cash register not found');
    }

    const totals =
      await this.cashRegisterRepository.getSalesTotalsByPaymentMethod(id);
    return CashRegisterDetailResponseDto.fromEntityWithSummary(
      register,
      totals,
    );
  }

  async open(
    dto: OpenCashRegisterDto,
    userId: string,
  ): Promise<CashRegisterResponseDto> {
    const existingOpen = await this.cashRegisterRepository.findOpen();
    if (existingOpen) {
      throw new ConflictException('A cash register is already open');
    }

    try {
      const created = await this.cashRegisterRepository.createOpen({
        openedById: userId,
        openingAmount: dto.openingAmount,
        notes: dto.notes?.trim(),
      });
      return CashRegisterResponseDto.fromEntity(created);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('A cash register is already open');
      }
      throw error;
    }
  }

  async close(
    id: string,
    dto: CloseCashRegisterDto,
    userId: string,
  ): Promise<CashRegisterDetailResponseDto> {
    const closed = await this.cashRegisterRepository.closeRegister({
      id,
      closedById: userId,
      actualCash: dto.actualCash,
      closingNotes: dto.notes?.trim(),
    });

    const totals =
      await this.cashRegisterRepository.getSalesTotalsByPaymentMethod(id);
    return CashRegisterDetailResponseDto.fromEntityWithSummary(closed, totals);
  }
}
