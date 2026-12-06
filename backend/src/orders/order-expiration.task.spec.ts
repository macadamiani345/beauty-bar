import {
  ConflictException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { OrderExpirationTask } from './order-expiration.task';
import { OrdersService } from './orders.service';

describe('OrderExpirationTask', () => {
  let ordersService: { findExpiredPendingIds: jest.Mock; cancel: jest.Mock };
  let task: OrderExpirationTask;
  let logError: jest.SpyInstance;

  beforeEach(() => {
    ordersService = {
      findExpiredPendingIds: jest.fn().mockResolvedValue(['a', 'b', 'c']),
      cancel: jest.fn().mockResolvedValue({}),
    };
    task = new OrderExpirationTask(ordersService as unknown as OrdersService);
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
    logError = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('cancela cada orden vencida y devuelve cuántas canceló', async () => {
    const now = new Date('2026-08-10T12:00:00Z');

    await expect(task.expirePendingOrders(now)).resolves.toBe(3);
    expect(ordersService.findExpiredPendingIds).toHaveBeenCalledWith(now);
    expect(ordersService.cancel.mock.calls).toEqual([['a'], ['b'], ['c']]);
  });

  it('ignora las órdenes que se pagaron o cancelaron mientras tanto', async () => {
    ordersService.cancel.mockRejectedValueOnce(
      new ConflictException('La orden ya está en estado CANCELLED'),
    );

    await expect(task.expirePendingOrders()).resolves.toBe(2);
    expect(logError).not.toHaveBeenCalled();
  });

  it('un error inesperado se registra y no corta la corrida', async () => {
    ordersService.cancel.mockRejectedValueOnce(
      new InternalServerErrorException('se cayó la base'),
    );

    await expect(task.expirePendingOrders()).resolves.toBe(2);
    expect(ordersService.cancel).toHaveBeenCalledTimes(3);
    expect(logError).toHaveBeenCalledWith(
      'No se pudo cancelar la orden vencida a',
      expect.any(String),
    );
  });

  it('no hace nada si no hay órdenes vencidas', async () => {
    ordersService.findExpiredPendingIds.mockResolvedValue([]);

    await expect(task.expirePendingOrders()).resolves.toBe(0);
    expect(ordersService.cancel).not.toHaveBeenCalled();
  });
});
