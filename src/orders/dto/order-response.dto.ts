import { ApiProperty } from '@nestjs/swagger';
import {
  DeliveryType,
  OrderStatus,
  PaymentMethod,
  type Order,
} from '@prisma/client';
import { PaginationMetaDto } from '../../common/dto/pagination-meta.dto';

export interface OrderItemWithVariantEntity {
  id: string;
  variantId: string;
  quantity: number;
  unitPrice: Order['totalAmount'];
  variant: {
    sku: string;
    size: string;
    color: string;
    product: {
      name: string;
      slug: string;
    };
  };
}

export interface OrderEntity {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  deliveryType: DeliveryType;
  deliveryZone: string | null;
  shippingCost: Order['shippingCost'];
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  totalAmount: Order['totalAmount'];
  confirmedById: string | null;
  cashRegisterId: string | null;
  createdAt: Date;
  updatedAt: Date;
  items: OrderItemWithVariantEntity[];
}

export class OrderItemResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440060' })
  id: string;

  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440020' })
  variantId: string;

  @ApiProperty({ example: 'NK-AF1-42-WHT' })
  sku: string;

  @ApiProperty({ example: 'Nike Air Force 1 Low' })
  productName: string;

  @ApiProperty({ example: 'nike-air-force-1-low' })
  productSlug: string;

  @ApiProperty({ example: '42' })
  size: string;

  @ApiProperty({ example: 'White' })
  color: string;

  @ApiProperty({ example: 1 })
  quantity: number;

  @ApiProperty({ example: 399.9 })
  unitPrice: number;

  @ApiProperty({ example: 399.9 })
  lineTotal: number;

  static fromEntity(item: OrderItemWithVariantEntity): OrderItemResponseDto {
    const dto = new OrderItemResponseDto();
    dto.id = item.id;
    dto.variantId = item.variantId;
    dto.sku = item.variant.sku;
    dto.productName = item.variant.product.name;
    dto.productSlug = item.variant.product.slug;
    dto.size = item.variant.size;
    dto.color = item.variant.color;
    dto.quantity = item.quantity;
    dto.unitPrice = item.unitPrice.toDecimalPlaces(2).toNumber();
    dto.lineTotal = item.unitPrice.mul(item.quantity).toDecimalPlaces(2).toNumber();
    return dto;
  }
}

export class PublicOrderResponseDto {
  @ApiProperty({ example: 'SC-A3F91C2B' })
  orderCode: string;

  @ApiProperty({ example: 'Juan Pérez' })
  customerName: string;

  @ApiProperty({ enum: DeliveryType, example: DeliveryType.DELIVERY })
  deliveryType: DeliveryType;

  @ApiProperty({ example: 'Miraflores, Lima', nullable: true })
  deliveryZone: string | null;

  @ApiProperty({ example: 10.0 })
  shippingCost: number;

  @ApiProperty({ enum: PaymentMethod, example: PaymentMethod.YAPE })
  paymentMethod: PaymentMethod;

  @ApiProperty({ enum: OrderStatus, example: OrderStatus.PENDING })
  status: OrderStatus;

  @ApiProperty({ example: 409.9 })
  totalAmount: number;

  @ApiProperty({ type: OrderItemResponseDto, isArray: true })
  items: OrderItemResponseDto[];

  @ApiProperty({ example: '2026-12-26T17:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2026-12-26T17:00:00.000Z' })
  updatedAt: Date;

  static fromEntity(order: OrderEntity): PublicOrderResponseDto {
    const dto = new PublicOrderResponseDto();
    dto.orderCode = order.orderCode;
    dto.customerName = order.customerName;
    dto.deliveryType = order.deliveryType;
    dto.deliveryZone = order.deliveryZone;
    dto.shippingCost = order.shippingCost.toDecimalPlaces(2).toNumber();
    dto.paymentMethod = order.paymentMethod;
    dto.status = order.status;
    dto.totalAmount = order.totalAmount.toDecimalPlaces(2).toNumber();
    dto.items = order.items.map((item) => OrderItemResponseDto.fromEntity(item));
    dto.createdAt = order.createdAt;
    dto.updatedAt = order.updatedAt;
    return dto;
  }
}

export class StaffOrderResponseDto extends PublicOrderResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440070' })
  id: string;

  @ApiProperty({ example: '999888777' })
  customerPhone: string;

  @ApiProperty({ example: null, nullable: true })
  confirmedById: string | null;

  @ApiProperty({ example: null, nullable: true })
  cashRegisterId: string | null;

  static fromEntity(order: OrderEntity): StaffOrderResponseDto {
    const dto = new StaffOrderResponseDto();
    Object.assign(dto, PublicOrderResponseDto.fromEntity(order));
    dto.id = order.id;
    dto.customerPhone = order.customerPhone;
    dto.confirmedById = order.confirmedById;
    dto.cashRegisterId = order.cashRegisterId;
    return dto;
  }
}

export class PaginatedOrdersResponseDto {
  @ApiProperty({ type: StaffOrderResponseDto, isArray: true })
  data: StaffOrderResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}
