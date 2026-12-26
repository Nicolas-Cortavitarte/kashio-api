import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DeliveryType, Prisma } from '@prisma/client';
import { buildPaginationMeta } from '../common/dto/pagination-meta.dto';
import type { CreateOrderDto } from './dto/create-order.dto';
import type { OrderQueryDto } from './dto/order-query.dto';
import {
  PublicOrderResponseDto,
  StaffOrderResponseDto,
  type PaginatedOrdersResponseDto,
} from './dto/order-response.dto';
import { OrderRepository } from './orders.repository';

const FALLBACK_DELIVERY_SHIPPING_COST = '10.00';

@Injectable()
export class OrderService {
  constructor(
    private readonly orderRepository: OrderRepository,
    private readonly configService: ConfigService,
  ) {}

  async findMany(query: OrderQueryDto): Promise<PaginatedOrdersResponseDto> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const { items, total } = await this.orderRepository.findMany(query);

    return {
      data: items.map((item) => StaffOrderResponseDto.fromEntity(item)),
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async findById(id: string): Promise<StaffOrderResponseDto> {
    const order = await this.orderRepository.findById(id);
    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return StaffOrderResponseDto.fromEntity(order);
  }

  async trackOrder(
    orderCode: string,
    phone: string,
  ): Promise<PublicOrderResponseDto> {
    const order = await this.orderRepository.findByCodeAndPhone(
      orderCode.trim().toUpperCase(),
      phone.trim(),
    );

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return PublicOrderResponseDto.fromEntity(order);
  }

  async createPublicOrder(dto: CreateOrderDto): Promise<PublicOrderResponseDto> {
    const variantIds = dto.items.map((item) => item.variantId);
    if (new Set(variantIds).size !== variantIds.length) {
      throw new BadRequestException('Duplicate variantId in order items');
    }

    let deliveryZone: string | null = null;
    let shippingCost = new Prisma.Decimal(0);

    if (dto.deliveryType === DeliveryType.DELIVERY) {
      const trimmedZone = dto.deliveryZone?.trim();
      if (!trimmedZone) {
        throw new BadRequestException(
          'deliveryZone is required when deliveryType is DELIVERY',
        );
      }
      deliveryZone = trimmedZone;
      shippingCost = this.getDefaultShippingCost();
    }

    const variants =
      await this.orderRepository.findActiveVariantsForCheckout(variantIds);
    const variantMap = new Map(variants.map((v) => [v.id, v]));

    let subtotal = new Prisma.Decimal(0);
    const pricedItems = dto.items.map((item) => {
      const variant = variantMap.get(item.variantId);
      if (!variant) {
        throw new NotFoundException(
          `Product variant not found: ${item.variantId}`,
        );
      }

      if (variant.stock < item.quantity) {
        throw new ConflictException(
          `Insufficient stock for SKU ${variant.sku} (available: ${variant.stock}, requested: ${item.quantity})`,
        );
      }

      const unitPrice = variant.priceOverride ?? variant.product.basePrice;
      subtotal = subtotal.plus(unitPrice.mul(item.quantity));

      return {
        variantId: item.variantId,
        quantity: item.quantity,
        unitPrice,
      };
    });

    const totalAmount = subtotal.plus(shippingCost);

    const payload = {
      customerName: dto.customerName.trim(),
      customerPhone: dto.customerPhone.trim(),
      deliveryType: dto.deliveryType,
      deliveryZone,
      shippingCost,
      paymentMethod: dto.paymentMethod,
      totalAmount,
      items: pricedItems,
    };

    try {
      const created = await this.orderRepository.createPendingOrder({
        orderCode: this.generateOrderCode(),
        ...payload,
      });
      return PublicOrderResponseDto.fromEntity(created);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const retried = await this.orderRepository.createPendingOrder({
          orderCode: this.generateOrderCode(),
          ...payload,
        });
        return PublicOrderResponseDto.fromEntity(retried);
      }
      throw error;
    }
  }

  async confirmOrder(
    id: string,
    userId: string,
  ): Promise<StaffOrderResponseDto> {
    const confirmed = await this.orderRepository.confirmOrder(id, userId);
    return StaffOrderResponseDto.fromEntity(confirmed);
  }

  async deliverOrder(id: string): Promise<StaffOrderResponseDto> {
    const delivered = await this.orderRepository.deliverOrder(id);
    return StaffOrderResponseDto.fromEntity(delivered);
  }

  async cancelOrder(
    id: string,
    userId: string,
  ): Promise<StaffOrderResponseDto> {
    const cancelled = await this.orderRepository.cancelOrder(id, userId);
    return StaffOrderResponseDto.fromEntity(cancelled);
  }

  private getDefaultShippingCost(): Prisma.Decimal {
    const raw =
      this.configService.get<string>('DEFAULT_DELIVERY_SHIPPING_COST') ??
      FALLBACK_DELIVERY_SHIPPING_COST;
    const parsed = new Prisma.Decimal(raw);
    return parsed.isNegative() ? new Prisma.Decimal(0) : parsed.toDecimalPlaces(2);
  }

  private generateOrderCode(): string {
    return `SC-${randomBytes(4).toString('hex').toUpperCase()}`;
  }
}
