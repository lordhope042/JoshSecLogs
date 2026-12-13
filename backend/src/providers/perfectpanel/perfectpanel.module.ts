import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';

import { PerfectPanelService } from './perfectpanel.service';

/**
 * Shared access to the PerfectPanel API v2 panels (JustAnotherPanel, Peakerr).
 *
 * Exported so the boosting domain (and any future module) can inject
 * PerfectPanelService and get a ready-to-use client per provider.
 */
@Module({
  imports: [
    HttpModule.register({
      timeout: 30_000,
      maxRedirects: 3,
    }),
    ConfigModule,
  ],
  providers: [PerfectPanelService],
  exports: [PerfectPanelService],
})
export class PerfectPanelModule {}
