import { Module } from '@nestjs/common';
import { InventoryController } from './inventory.controller';
import { InventoryRepository } from './inventory.repository';
import { InventoryService } from './inventory.service';
import { InventoryPolicy } from './policies/inventory.policy';

@Module({
  controllers: [InventoryController],
  providers: [InventoryRepository, InventoryService, InventoryPolicy],
  exports: [InventoryRepository, InventoryService],
})
export class InventoryModule {}
