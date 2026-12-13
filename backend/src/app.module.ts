import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";

import { PrismaModule } from "./prisma/prisma.module";
import { UsersModule } from "./users/users.module";
import { AuthModule } from "./auth/auth.module";

import { WalletModule } from "./wallet/wallet.module";
import { PaymentsModule } from "./payment/payments.module";
import { OrdersModule } from "./orders/orders.module";
import { BoostingModule } from "./boosting/boosting.module";

import { FiveSimModule } from "./providers/fivesim/fivesim.module";
import { SmsBowerModule } from "./providers/smsbower/smsbower.module";

import { AdminModule } from "./admin/admin.module";

import { MarketplaceModule } from "./marketplace/marketplace.module";
import { SocialLogModule } from "./social-logs/social-log.module";
import { ApiKeysModule } from "./api-keys/api-keys.module";
import { NotificationModule } from "./notifications/notification.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),

    /* Core */
    PrismaModule,

    /* Authentication */
    UsersModule,
    AuthModule,

    /* Wallet */
    WalletModule,

    /* Payments */
    PaymentsModule,

    /* Providers */
    FiveSimModule,
    SmsBowerModule,

    /* Admin */
    AdminModule,

    /* Orders */
    OrdersModule,

    /* Social Boosting */
    BoostingModule,

    /* Marketplace */
    MarketplaceModule,

    /* Social Logs */
    SocialLogModule,

    /* API Keys */
    ApiKeysModule,

    /* Notifications */
    NotificationModule,
  ],
})
export class AppModule {}