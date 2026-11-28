import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import './prisma.service';

// Every folder under src/modules is wired in, one principle per prefix.
// Routes are namespaced where two principles would otherwise collide:
// SRP owns /orders, LSP lives under /LSP/orders, OCP under /OCP/orders.

//SRP
import { ProductsModule } from './modules/SRP/products/products.module';
import { OrdersModule } from './modules/SRP/orders/orders.module';
//OCP
import { OCPOrdersModule } from './modules/OCP/orders/orders.module';
import { PaymentModule } from './modules/OCP/payment/payment.module';
//LSP
import { LSPOrdersModule } from './modules/LSP/orders/orders.module';
//ISP
import { NotificationModule } from './modules/ISP/notifications/notification.module';
//DIP
import { StorageModule } from './modules/DIP/storage/storage.module';

@Module({
  imports: [
    ProductsModule,
    OrdersModule,
    OCPOrdersModule,
    PaymentModule,
    LSPOrdersModule,
    NotificationModule,
    StorageModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
