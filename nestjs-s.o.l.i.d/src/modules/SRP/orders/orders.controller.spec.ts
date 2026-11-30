import { jest } from '@jest/globals';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { EmailsService } from '../emails/emails.service';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

describe('SRP OrdersController (POST /orders)', () => {
  let app: INestApplication;
  const submitOrder = jest.fn<(data: unknown) => Promise<unknown>>();
  const sendOrderEmail = jest.fn<(id: number) => Promise<void>>();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [OrdersController],
      providers: [
        { provide: OrdersService, useValue: { submitOrder } },
        { provide: EmailsService, useValue: { sendOrderEmail } },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    // Same pipe options as src/main.ts
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    submitOrder.mockReset();
    sendOrderEmail.mockReset();
  });

  it('creates the order, sends the email and returns the order number', async () => {
    submitOrder.mockResolvedValue({ orderId: 7, totalPrice: 0 });

    const res = await request(app.getHttpServer())
      .post('/orders')
      .send({ productId: 3 });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      message: 'Thanks for you order!',
      orderNumber: 7,
    });
    expect(submitOrder).toHaveBeenCalledWith({
      products: { connect: [{ productId: 3 }] },
    });
    expect(sendOrderEmail).toHaveBeenCalledWith(7);
  });

  it.each([
    ['a missing productId', {}],
    ['a string productId', { productId: 'abc' }],
    ['a fractional productId', { productId: 1.5 }],
    ['a zero productId', { productId: 0 }],
    ['a negative productId', { productId: -4 }],
  ])('rejects %s with 400 before touching the service', async (_n, body) => {
    const res = await request(app.getHttpServer()).post('/orders').send(body);

    expect(res.status).toBe(400);
    expect(submitOrder).not.toHaveBeenCalled();
    expect(sendOrderEmail).not.toHaveBeenCalled();
  });
});
