import {
  ArgumentsHost,
  BadRequestException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { AllExceptionsFilter } from './all-exceptions.filter';

function buildHost() {
  const response = { status: jest.fn(), json: jest.fn() };
  response.status.mockReturnValue(response);
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({
        method: 'POST',
        originalUrl: '/payments/webhook?data.id=1',
      }),
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;
  return { host, response };
}

describe('AllExceptionsFilter', () => {
  const filter = new AllExceptionsFilter();
  let logWarn: jest.SpyInstance;
  let logError: jest.SpyInstance;

  beforeEach(() => {
    logWarn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    logError = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('un 5xx lanzado a propósito se registra en una línea, sin stack', () => {
    const { host, response } = buildHost();

    filter.catch(
      new ServiceUnavailableException('No se pudo consultar el pago'),
      host,
    );

    expect(logWarn).toHaveBeenCalledWith(
      'POST /payments/webhook?data.id=1 → 503: No se pudo consultar el pago',
    );
    expect(logError).not.toHaveBeenCalled();
    expect(response.status).toHaveBeenCalledWith(503);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 503,
        error: 'Service Unavailable',
        message: 'No se pudo consultar el pago',
      }),
    );
  });

  it('un error inesperado se registra con el stack y responde 500 genérico', () => {
    const { host, response } = buildHost();
    const bug = new TypeError('cannot read properties of undefined');

    filter.catch(bug, host);

    expect(logError).toHaveBeenCalledWith(
      'POST /payments/webhook?data.id=1',
      bug.stack,
    );
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 500,
        message: 'Error interno del servidor',
      }),
    );
  });

  it('un error de Prisma no contemplado registra su código y el stack', () => {
    const { host } = buildHost();
    const error = new Prisma.PrismaClientKnownRequestError('timeout', {
      code: 'P1008',
      clientVersion: 'test',
    });

    filter.catch(error, host);

    expect(logError).toHaveBeenCalledWith(
      'POST /payments/webhook?data.id=1 (Prisma P1008)',
      error.stack,
    );
  });

  it('los 4xx no se registran (los registra el interceptor de logging)', () => {
    const { host, response } = buildHost();

    filter.catch(new BadRequestException(['delta no puede ser 0']), host);

    expect(logWarn).not.toHaveBeenCalled();
    expect(logError).not.toHaveBeenCalled();
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        message: ['delta no puede ser 0'],
      }),
    );
  });

  it.each([
    ['P2002', 409],
    ['P2003', 409],
    ['P2025', 404],
  ])('traduce el error de Prisma %s a %i', (code, status) => {
    const { host, response } = buildHost();

    filter.catch(
      new Prisma.PrismaClientKnownRequestError('x', {
        code,
        clientVersion: 'test',
      }),
      host,
    );

    expect(response.status).toHaveBeenCalledWith(status);
  });
});
