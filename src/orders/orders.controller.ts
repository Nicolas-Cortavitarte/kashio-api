import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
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
import { Throttle } from '@nestjs/throttler';
import type { AuthenticatedUserProfile } from '../auth/auth.types';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrderQueryDto, TrackOrderQueryDto } from './dto/order-query.dto';
import {
  PaginatedOrdersResponseDto,
  PublicOrderResponseDto,
  StaffOrderResponseDto,
} from './dto/order-response.dto';
import { OrderService } from './orders.service';
import { OrderPolicy } from './policies/order.policy';

@ApiTags('Orders')
@Controller('orders')
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Post()
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiBadRequestResponse({
    description: 'Invalid items, duplicate variantId, or missing deliveryZone',
  })
  @ApiNotFoundResponse({ description: 'One or more variants were not found' })
  @ApiConflictResponse({ description: 'Insufficient stock for requested items' })
  @ApiOperation({
    summary:
      'Create a PENDING order from public checkout (prices and shipping calculated server-side)',
  })
  @ApiCreatedResponse({ type: PublicOrderResponseDto })
  createPublicOrder(
    @Body() dto: CreateOrderDto,
  ): Promise<PublicOrderResponseDto> {
    return this.orderService.createPublicOrder(dto);
  }

  @Get('track/:orderCode')
  @Public()
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiNotFoundResponse({ description: 'Order not found' })
  @ApiOperation({
    summary: 'Track an order publicly using orderCode and customer phone',
  })
  @ApiOkResponse({ type: PublicOrderResponseDto })
  trackOrder(
    @Param('orderCode') orderCode: string,
    @Query() query: TrackOrderQueryDto,
  ): Promise<PublicOrderResponseDto> {
    return this.orderService.trackOrder(orderCode, query.phone);
  }

  @Get()
  @Can(OrderPolicy, 'read')
  @ApiBearerAuth()
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'ADMIN or SELLER role required' })
  @ApiOperation({ summary: 'List orders with filters (ADMIN / SELLER)' })
  @ApiOkResponse({ type: PaginatedOrdersResponseDto })
  findMany(@Query() query: OrderQueryDto): Promise<PaginatedOrdersResponseDto> {
    return this.orderService.findMany(query);
  }

  @Get(':id')
  @Can(OrderPolicy, 'read')
  @ApiBearerAuth()
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'ADMIN or SELLER role required' })
  @ApiNotFoundResponse({ description: 'Order not found' })
  @ApiOperation({ summary: 'Get order details by ID (ADMIN / SELLER)' })
  @ApiOkResponse({ type: StaffOrderResponseDto })
  findById(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<StaffOrderResponseDto> {
    return this.orderService.findById(id);
  }

  @Post(':id/confirm')
  @Can(OrderPolicy, 'confirm')
  @ApiBearerAuth()
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'ADMIN or SELLER role required' })
  @ApiNotFoundResponse({ description: 'Order or variant not found' })
  @ApiConflictResponse({
    description: 'Invalid status, no open cash register, or insufficient stock',
  })
  @ApiOperation({
    summary:
      'Confirm a PENDING order atomically, deducting stock and linking to open cash register (ADMIN / SELLER)',
  })
  @ApiOkResponse({ type: StaffOrderResponseDto })
  confirmOrder(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUserProfile,
  ): Promise<StaffOrderResponseDto> {
    return this.orderService.confirmOrder(id, user.id);
  }

  @Post(':id/deliver')
  @Can(OrderPolicy, 'deliver')
  @ApiBearerAuth()
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'ADMIN or SELLER role required' })
  @ApiNotFoundResponse({ description: 'Order not found' })
  @ApiConflictResponse({ description: 'Only CONFIRMED orders can be delivered' })
  @ApiOperation({
    summary: 'Mark a CONFIRMED order as DELIVERED (ADMIN / SELLER)',
  })
  @ApiOkResponse({ type: StaffOrderResponseDto })
  deliverOrder(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<StaffOrderResponseDto> {
    return this.orderService.deliverOrder(id);
  }

  @Post(':id/cancel')
  @Can(OrderPolicy, 'cancel')
  @ApiBearerAuth()
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'ADMIN or SELLER role required' })
  @ApiNotFoundResponse({ description: 'Order not found' })
  @ApiConflictResponse({ description: 'Cannot cancel DELIVERED or CANCELLED order' })
  @ApiOperation({
    summary:
      'Cancel a PENDING or CONFIRMED order (restores stock if CONFIRMED) (ADMIN / SELLER)',
  })
  @ApiOkResponse({ type: StaffOrderResponseDto })
  cancelOrder(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUserProfile,
  ): Promise<StaffOrderResponseDto> {
    return this.orderService.cancelOrder(id, user.id);
  }
}
