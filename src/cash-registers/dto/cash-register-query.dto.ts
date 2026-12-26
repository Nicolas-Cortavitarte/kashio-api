import { ApiPropertyOptional } from '@nestjs/swagger';
import { CashRegisterStatus } from '@prisma/client';
import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class CashRegisterQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: CashRegisterStatus,
    example: CashRegisterStatus.CLOSED,
  })
  @IsOptional()
  @IsEnum(CashRegisterStatus)
  status?: CashRegisterStatus;
}
