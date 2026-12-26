import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedUserProfile } from '../auth/auth.types';
import { CashRegisterService } from './cash-registers.service';
import { CashRegisterQueryDto } from './dto/cash-register-query.dto';
import {
  CashRegisterDetailResponseDto,
  CashRegisterResponseDto,
  PaginatedCashRegistersResponseDto,
} from './dto/cash-register-response.dto';
import {
  CloseCashRegisterDto,
  OpenCashRegisterDto,
} from './dto/cash-register.dto';
import { CashRegisterPolicy } from './policies/cash-register.policy';

@ApiTags('Cash Registers')
@ApiBearerAuth()
@Controller('cash-registers')
export class CashRegisterController {
  constructor(private readonly cashRegisterService: CashRegisterService) {}

  @Get('current')
  @Can(CashRegisterPolicy, 'readCurrent')
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'ADMIN or SELLER role required' })
  @ApiNotFoundResponse({ description: 'No open cash register found' })
  @ApiOperation({
    summary: 'Get currently open cash register with live summary (ADMIN / SELLER)',
  })
  @ApiOkResponse({ type: CashRegisterDetailResponseDto })
  findCurrent(): Promise<CashRegisterDetailResponseDto> {
    return this.cashRegisterService.findCurrent();
  }

  @Get()
  @Can(CashRegisterPolicy, 'readHistory')
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  @ApiOperation({ summary: 'List cash register history (ADMIN only)' })
  @ApiOkResponse({ type: PaginatedCashRegistersResponseDto })
  findMany(
    @Query() query: CashRegisterQueryDto,
  ): Promise<PaginatedCashRegistersResponseDto> {
    return this.cashRegisterService.findMany(query);
  }

  @Post('open')
  @Can(CashRegisterPolicy, 'open')
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'ADMIN or SELLER role required' })
  @ApiConflictResponse({ description: 'A cash register is already open' })
  @ApiOperation({ summary: 'Open a new cash register (ADMIN / SELLER)' })
  @ApiCreatedResponse({ type: CashRegisterResponseDto })
  open(
    @Body() dto: OpenCashRegisterDto,
    @CurrentUser() user: AuthenticatedUserProfile,
  ): Promise<CashRegisterResponseDto> {
    return this.cashRegisterService.open(dto, user.id);
  }

  @Get(':id')
  @Can(CashRegisterPolicy, 'readHistory')
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  @ApiNotFoundResponse({ description: 'Cash register not found' })
  @ApiOperation({
    summary: 'Get cash register details with payment summary (ADMIN only)',
  })
  @ApiOkResponse({ type: CashRegisterDetailResponseDto })
  findById(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CashRegisterDetailResponseDto> {
    return this.cashRegisterService.findById(id);
  }

  @Post(':id/close')
  @Can(CashRegisterPolicy, 'close')
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'ADMIN or SELLER role required' })
  @ApiNotFoundResponse({ description: 'Cash register not found' })
  @ApiConflictResponse({ description: 'Cash register is already closed' })
  @ApiOperation({
    summary: 'Close an open cash register atomically (ADMIN / SELLER)',
  })
  @ApiOkResponse({ type: CashRegisterDetailResponseDto })
  close(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CloseCashRegisterDto,
    @CurrentUser() user: AuthenticatedUserProfile,
  ): Promise<CashRegisterDetailResponseDto> {
    return this.cashRegisterService.close(id, dto, user.id);
  }
}
