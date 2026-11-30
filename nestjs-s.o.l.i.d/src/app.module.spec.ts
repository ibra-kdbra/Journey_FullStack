import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './app.module';
import { PrismaService } from './prisma.service';

// Boots the whole AppModule (no database: PrismaService is replaced) to prove
// every SOLID module is wired in and no two controllers fight over a route.
describe('AppModule wiring', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({
        order: { create: async () => ({ orderId: 1, totalPrice: 0 }) },
        product: { findMany: async () => [] },
      })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves the ISP notification routes', async () => {
    const res = await request(app.getHttpServer())
      .post('/email')
      .send({ to: 'a@b.c', subject: 's', body: 'b' });
    expect(res.status).toBe(201);
  });

  it('serves the DIP storage route through the injected StorageFetcher', async () => {
    // the Google Cloud fetcher is a stub, so the call fails inside it: 500
    // proves the controller resolved its abstract dependency; 404 would not.
    const res = await request(app.getHttpServer()).get('/storage/file/x');
    expect(res.status).not.toBe(404);
  });

  it('serves SRP /orders and keeps OCP and LSP under their own prefixes', async () => {
    const http = app.getHttpServer();
    expect((await request(http).get('/products')).status).toBe(200);
    expect(
      (await request(http).post('/orders').send({ productId: 1 })).status,
    ).toBe(201);
    expect((await request(http).get('/LSP/orders/pricing/abc')).status).toBe(
      400,
    );
  });
});
