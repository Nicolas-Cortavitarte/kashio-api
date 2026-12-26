import { Module } from '@nestjs/common';
import { AuthenticationModule, type Duration } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';
import { UsersModule } from './users/users.module';
import { CategoryModule } from './categories/categories.module';
import { ProductModule } from './products/products.module';
import { InventoryModule } from './inventory/inventory.module';
import { CashRegisterModule } from './cash-registers/cash-registers.module';
import { OrderModule } from './orders/orders.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 60,
      },
    ]),
    AuthenticationModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const jwtSecret = configService.getOrThrow<string>('JWT_SECRET');
        if (jwtSecret.length < 32) {
          throw new Error('JWT_SECRET must be at least 32 characters long');
        }

        const ttl = (configService.get<string>('JWT_EXPIRES_IN') ??
          '1d') as Duration;

        return {
          accessToken: {
            key: jwtSecret,
            ttl,
            issuer: 'soucode-catalog-api',
            audience: 'soucode-catalog',
          },
          refreshToken: false,
        };
      },
    }),
    AuthorizationModule.forRoot(),
    PrismaModule,
    HealthModule,
    UsersModule,
    AuthModule,
    CategoryModule,
    ProductModule,
    InventoryModule,
    CashRegisterModule,
    OrderModule,
  ],
  controllers: [AppController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    AppService,
  ],
})
export class AppModule { }
