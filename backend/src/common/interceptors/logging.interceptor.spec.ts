import { CallHandler, ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of } from 'rxjs';
import { LoggingInterceptor } from './logging.interceptor';

describe('LoggingInterceptor', () => {
  it('deja pasar sin registrar nada lo que no es una petición HTTP', async () => {
    const switchToHttp = jest.fn();
    const context = {
      getType: () => 'rpc',
      switchToHttp,
    } as unknown as ExecutionContext;
    const next: CallHandler = { handle: () => of('resultado') };

    const result = new LoggingInterceptor().intercept(context, next);

    await expect(lastValueFrom(result)).resolves.toBe('resultado');
    expect(switchToHttp).not.toHaveBeenCalled();
  });
});
