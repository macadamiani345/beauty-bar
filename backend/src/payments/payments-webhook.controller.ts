import {
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { PaymentsWebhookService } from './payments-webhook.service';

/**
 * Notificaciones de Mercado Pago. No es para clientes, así que no figura en Swagger.
 * Mercado Pago llama a POST /payments/webhook?data.id=<pago>&type=payment con
 * los headers x-signature y x-request-id. El body no se usa: todo lo que importa
 * se consulta a Mercado Pago.
 */
@ApiExcludeController()
@Controller('payments')
export class PaymentsWebhookController {
  constructor(private readonly webhookService: PaymentsWebhookService) {}

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  handle(
    @Headers('x-signature') signature: string | undefined,
    @Headers('x-request-id') requestId: string | undefined,
    @Query('data.id') dataId: string | undefined,
    @Query('type') type: string | undefined,
  ): Promise<void> {
    return this.webhookService.handle({ signature, requestId, dataId, type });
  }
}
