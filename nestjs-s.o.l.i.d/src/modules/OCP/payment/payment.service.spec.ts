import { jest } from '@jest/globals';
import { Order } from '@prisma/client';
import { PaymentGateway, PAYMENT_METHOD } from './payment.gateway';
import { PaymentService } from './payment.service';

describe('PaymentService (OCP)', () => {
  const order: Order = { orderId: 1, totalPrice: 100 };
  let service: PaymentService;

  beforeEach(() => {
    service = new PaymentService();
  });

  it('routes the payment to the registered gateway', async () => {
    const gateway: PaymentGateway = { processPayment: jest.fn() };
    service.registerPaymentGateway(PAYMENT_METHOD.CREDIT_CARD, gateway);

    await service.processPayment(order, PAYMENT_METHOD.CREDIT_CARD);

    expect(gateway.processPayment).toHaveBeenCalledWith(order);
  });

  it('supports a new method by registering a gateway, without modifying the service', async () => {
    const paypal: PaymentGateway = { processPayment: jest.fn() };
    const card: PaymentGateway = { processPayment: jest.fn() };
    service.registerPaymentGateway(PAYMENT_METHOD.PAYPAL, paypal);
    service.registerPaymentGateway(PAYMENT_METHOD.CREDIT_CARD, card);

    await service.processPayment(order, PAYMENT_METHOD.PAYPAL);

    expect(paypal.processPayment).toHaveBeenCalledTimes(1);
    expect(card.processPayment).not.toHaveBeenCalled();
  });

  it('rejects an unsupported payment method', async () => {
    await expect(
      service.processPayment(order, PAYMENT_METHOD.Bitcoin),
    ).rejects.toThrow('Unsupported payment method!');
  });
});
