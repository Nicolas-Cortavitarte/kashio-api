import { Module } from '@nestjs/common';
import { CashRegisterController } from './cash-registers.controller';
import { CashRegisterRepository } from './cash-registers.repository';
import { CashRegisterService } from './cash-registers.service';
import { CashRegisterPolicy } from './policies/cash-register.policy';

@Module({
  controllers: [CashRegisterController],
  providers: [CashRegisterRepository, CashRegisterService, CashRegisterPolicy],
  exports: [CashRegisterRepository, CashRegisterService],
})
export class CashRegisterModule {}
