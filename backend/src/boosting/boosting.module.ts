import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { WalletModule } from '../wallet/wallet.module';
import { PerfectPanelModule } from '../providers/perfectpanel/perfectpanel.module';

import { BoostingService } from './boosting.service';
import { BoostingController } from './boosting.controller';
import { BoostingAdminController } from './boosting.admin.controller';

@Module({
  imports: [PrismaModule, WalletModule, PerfectPanelModule],
  controllers: [BoostingController, BoostingAdminController],
  providers: [BoostingService],
  exports: [BoostingService],
})
export class BoostingModule {}
