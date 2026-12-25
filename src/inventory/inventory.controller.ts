import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBadRequestResponse,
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
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { CreateInventoryMovementDto } from './dto/create-inventory-movement.dto';
import { InventoryMovementsQueryDto } from './dto/inventory-query.dto';
import {
  InventoryMovementResponseDto,
  PaginatedInventoryMovementsResponseDto,
  PaginatedLowStockVariantsResponseDto,
} from './dto/inventory-response.dto';
import { InventoryService } from './inventory.service';
import { InventoryPolicy } from './policies/inventory.policy';

@ApiTags('Inventory')
@ApiBearerAuth()
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get('movements')
  @Can(InventoryPolicy, 'read')
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'ADMIN or SELLER role required' })
  @ApiOperation({ summary: 'List Kardex inventory movements (ADMIN / SELLER)' })
  @ApiOkResponse({ type: PaginatedInventoryMovementsResponseDto })
  findMovements(
    @Query() query: InventoryMovementsQueryDto,
  ): Promise<PaginatedInventoryMovementsResponseDto> {
    return this.inventoryService.findMovements(query);
  }

  @Get('low-stock')
  @Can(InventoryPolicy, 'read')
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'ADMIN or SELLER role required' })
  @ApiOperation({
    summary: 'List active variants with stock <= minStock (ADMIN / SELLER)',
  })
  @ApiOkResponse({ type: PaginatedLowStockVariantsResponseDto })
  findLowStockVariants(
    @Query() query: PaginationQueryDto,
  ): Promise<PaginatedLowStockVariantsResponseDto> {
    return this.inventoryService.findLowStockVariants(query);
  }

  @Post('movements')
  @Can(InventoryPolicy, 'create')
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  @ApiBadRequestResponse({
    description: 'Invalid quantity for movement type or unchanged stock',
  })
  @ApiNotFoundResponse({ description: 'Product variant not found' })
  @ApiConflictResponse({ description: 'Insufficient stock for OUT movement' })
  @ApiOperation({
    summary:
      'Register manual IN, OUT, or ADJUSTMENT stock movement atomically (ADMIN only)',
  })
  @ApiCreatedResponse({ type: InventoryMovementResponseDto })
  createMovement(
    @Body() dto: CreateInventoryMovementDto,
    @CurrentUser() user: AuthenticatedUserProfile,
  ): Promise<InventoryMovementResponseDto> {
    return this.inventoryService.createMovement(dto, user.id);
  }
}
