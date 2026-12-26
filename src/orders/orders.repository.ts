import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CashRegisterStatus,
  DeliveryType,
  MovementType,
  OrderStatus,
  PaymentMethod,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { OrderQueryDto } from './dto/order-query.dto';
import type { OrderEntity } from './dto/order-response.dto';

const ORDER_SELECT = {
  id: true,
  orderCode: true,
  customerName: true,
  customerPhone: true,
  deliveryType: true,
  deliveryZone: true,
  shippingCost: true,
  paymentMethod: true,
  status: true,
  totalAmount: true,
  confirmedById: true,
  cashRegisterId: true,
  createdAt: true,
  updatedAt: true,
  items: {
    select: {
      id: true,
      variantId: true,
      quantity: true,
      unitPrice: true,
      variant: {
        select: {
          sku: true,
          size: true,
          color: true,
          product: {
            select: {
              name: true,
              slug: true,
            },
          },
        },
      },
    },
    orderBy: { id: 'asc' },
  },
} as const;

export interface VariantForCheckout {
  id: string;
  sku: string;
  stock: number;
  priceOverride: Prisma.Decimal | null;
  product: {
    basePrice: Prisma.Decimal;
  };
}

@Injectable()
export class OrderRepository {
  constructor(private readonly prisma: PrismaService) { }

  async findMany(
    query: OrderQueryDto,
  ): Promise<{ items: OrderEntity[]; total: number }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const phone = query.customerPhone?.trim();

    const where: Prisma.OrderWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.paymentMethod ? { paymentMethod: query.paymentMethod } : {}),
      ...(query.deliveryType ? { deliveryType: query.deliveryType } : {}),
      ...(phone ? { customerPhone: phone } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip,
        take: limit,
        select: ORDER_SELECT,
      }),
      this.prisma.order.count({ where }),
    ]);

    return { items, total };
  }

  findById(id: string): Promise<OrderEntity | null> {
    return this.prisma.order.findUnique({
      where: { id },
      select: ORDER_SELECT,
    });
  }

  findByCodeAndPhone(
    orderCode: string,
    customerPhone: string,
  ): Promise<OrderEntity | null> {
    return this.prisma.order.findFirst({
      where: { orderCode, customerPhone },
      select: ORDER_SELECT,
    });
  }

  findActiveVariantsForCheckout(
    variantIds: string[],
  ): Promise<VariantForCheckout[]> {
    return this.prisma.productVariant.findMany({
      where: {
        id: { in: variantIds },
        deletedAt: null,
        product: {
          deletedAt: null,
          isActive: true,
        },
      },
      select: {
        id: true,
        sku: true,
        stock: true,
        priceOverride: true,
        product: {
          select: {
            basePrice: true,
          },
        },
      },
    });
  }

  createPendingOrder(data: {
    orderCode: string;
    customerName: string;
    customerPhone: string;
    deliveryType: DeliveryType;
    deliveryZone: string | null;
    shippingCost: Prisma.Decimal;
    paymentMethod: PaymentMethod;
    totalAmount: Prisma.Decimal;
    items: Array<{
      variantId: string;
      quantity: number;
      unitPrice: Prisma.Decimal;
    }>;
  }): Promise<OrderEntity> {
    return this.prisma.order.create({
      data: {
        orderCode: data.orderCode,
        customerName: data.customerName,
        customerPhone: data.customerPhone,
        deliveryType: data.deliveryType,
        deliveryZone: data.deliveryZone,
        shippingCost: data.shippingCost,
        paymentMethod: data.paymentMethod,
        status: OrderStatus.PENDING,
        totalAmount: data.totalAmount,
        items: {
          create: data.items,
        },
      },
      select: ORDER_SELECT,
    });
  }

  confirmOrder(orderId: string, userId: string): Promise<OrderEntity> {
    return this.prisma.$transaction(async (tx) => {
      const orderRows = await tx.$queryRaw<
        Array<{ id: string; order_code: string; status: OrderStatus }>
      >`
        SELECT "id", "order_code", "status"
        FROM "orders"
        WHERE "id" = ${orderId}::uuid
        FOR UPDATE
      `;

      const order = orderRows[0];
      if (!order) {
        throw new NotFoundException('Order not found');
      }

      if (order.status !== OrderStatus.PENDING) {
        throw new ConflictException(
          `Only PENDING orders can be confirmed (current: ${order.status})`,
        );
      }

      const openRegister = await tx.cashRegister.findFirst({
        where: { status: CashRegisterStatus.OPEN },
        select: { id: true },
      });

      if (!openRegister) {
        throw new ConflictException(
          'Cannot confirm order without an open cash register',
        );
      }

      const orderItems = await tx.orderItem.findMany({
        where: { orderId },
        orderBy: { variantId: 'asc' },
        select: { variantId: true, quantity: true },
      });

      const variantIds = orderItems.map((item) => item.variantId);
      const lockedVariants = await tx.$queryRaw<
        Array<{ id: string; sku: string; stock: number }>
      >`
        SELECT "id", "sku", "stock"
        FROM "product_variants"
        WHERE "id" = ANY(${variantIds}::uuid[])
        ORDER BY "id" ASC
        FOR UPDATE
      `;

      const variantMap = new Map(lockedVariants.map((v) => [v.id, v]));

      for (const item of orderItems) {
        const variant = variantMap.get(item.variantId);
        if (!variant) {
          throw new NotFoundException(`Product variant not found: ${item.variantId}`);
        }
        if (variant.stock < item.quantity) {
          throw new ConflictException(
            `Insufficient stock for SKU ${variant.sku} (available: ${variant.stock}, requested: ${item.quantity})`,
          );
        }
      }

      for (const item of orderItems) {
        const variant = variantMap.get(item.variantId)!;
        const stockBefore = variant.stock;
        const stockAfter = stockBefore - item.quantity;

        await tx.productVariant.update({
          where: { id: item.variantId },
          data: { stock: stockAfter },
        });

        await tx.inventoryMovement.create({
          data: {
            variantId: item.variantId,
            orderId,
            userId,
            type: MovementType.OUT,
            quantity: item.quantity,
            stockBefore,
            stockAfter,
            reason: `Order confirmed: ${order.order_code}`,
          },
        });
      }

      return tx.order.update({
        where: { id: orderId },
        data: {
          status: OrderStatus.CONFIRMED,
          confirmedById: userId,
          cashRegisterId: openRegister.id,
        },
        select: ORDER_SELECT,
      });
    });
  }

  deliverOrder(orderId: string): Promise<OrderEntity> {
    return this.prisma.$transaction(async (tx) => {
      const orderRows = await tx.$queryRaw<
        Array<{ id: string; status: OrderStatus }>
      >`
        SELECT "id", "status"
        FROM "orders"
        WHERE "id" = ${orderId}::uuid
        FOR UPDATE
      `;

      const order = orderRows[0];
      if (!order) {
        throw new NotFoundException('Order not found');
      }

      if (order.status !== OrderStatus.CONFIRMED) {
        throw new ConflictException(
          `Only CONFIRMED orders can be delivered (current: ${order.status})`,
        );
      }

      return tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.DELIVERED },
        select: ORDER_SELECT,
      });
    });
  }

  cancelOrder(orderId: string, userId: string): Promise<OrderEntity> {
    return this.prisma.$transaction(async (tx) => {
      const orderRows = await tx.$queryRaw<
        Array<{ id: string; order_code: string; status: OrderStatus }>
      >`
        SELECT "id", "order_code", "status"
        FROM "orders"
        WHERE "id" = ${orderId}::uuid
        FOR UPDATE
      `;

      const order = orderRows[0];
      if (!order) {
        throw new NotFoundException('Order not found');
      }

      if (
        order.status === OrderStatus.CANCELLED ||
        order.status === OrderStatus.DELIVERED
      ) {
        throw new ConflictException(
          `Cannot cancel order in status ${order.status}`,
        );
      }

      if (order.status === OrderStatus.CONFIRMED) {
        const orderItems = await tx.orderItem.findMany({
          where: { orderId },
          orderBy: { variantId: 'asc' },
          select: { variantId: true, quantity: true },
        });

        const variantIds = orderItems.map((item) => item.variantId);
        const lockedVariants = await tx.$queryRaw<
          Array<{ id: string; stock: number }>
        >`
          SELECT "id", "stock"
          FROM "product_variants"
          WHERE "id" = ANY(${variantIds}::uuid[])
          ORDER BY "id" ASC
          FOR UPDATE
        `;

        const variantMap = new Map(lockedVariants.map((v) => [v.id, v]));

        for (const item of orderItems) {
          const variant = variantMap.get(item.variantId);
          if (!variant) {
            throw new NotFoundException(`Product variant not found: ${item.variantId}`);
          }

          const stockBefore = variant.stock;
          const stockAfter = stockBefore + item.quantity;

          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: stockAfter },
          });

          await tx.inventoryMovement.create({
            data: {
              variantId: item.variantId,
              orderId,
              userId,
              type: MovementType.IN,
              quantity: item.quantity,
              stockBefore,
              stockAfter,
              reason: `Order cancelled: ${order.order_code}`,
            },
          });
        }
      }

      return tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.CANCELLED },
        select: ORDER_SELECT,
      });
    });
  }
}
