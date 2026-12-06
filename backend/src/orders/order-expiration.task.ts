import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { OrdersService } from './orders.service';

/**
 * Cada 5 minutos cancela las órdenes PENDING vencidas y devuelve su stock.
 * Es seguro aunque corra en varias instancias o en paralelo con un pago:
 * cancel() solo actúa si la orden sigue PENDING.
 */
@Injectable()
export class OrderExpirationTask {
  private readonly logger = new Logger(OrderExpirationTask.name);

  constructor(private readonly ordersService: OrdersService) {}

  @Cron(CronExpression.EVERY_5_MINUTES, {
    name: 'expire-pending-orders',
    waitForCompletion: true, // no arranca otra corrida si la anterior no terminó
  })
  async expirePendingOrders(now = new Date()): Promise<number> {
    const ids = await this.ordersService.findExpiredPendingIds(now);
    let cancelled = 0;

    for (const id of ids) {
      try {
        await this.ordersService.cancel(id);
        cancelled++;
      } catch (error) {
        // Se pagó o se canceló entre la búsqueda y la cancelación: no hay nada que hacer.
        if (error instanceof ConflictException) continue;
        // Cualquier otro error no corta la corrida: las demás órdenes se siguen procesando.
        this.logger.error(
          `No se pudo cancelar la orden vencida ${id}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }

    if (cancelled > 0) {
      this.logger.log(`Órdenes vencidas canceladas: ${cancelled}`);
    }
    return cancelled;
  }
}
