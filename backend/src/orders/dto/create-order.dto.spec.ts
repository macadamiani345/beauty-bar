import { ValidationPipe } from '@nestjs/common';
import { CreateOrderDto } from './create-order.dto';

// Mismo pipe que registra AppModule.
const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  stopAtFirstError: true,
});

const PRODUCT_A = '3f1c2a9e-8b7d-4c51-9a3e-2f6d1b0c7e45';
const PRODUCT_B = '7a2b3c4d-5e6f-4a1b-8c9d-0e1f2a3b4c5d';

const validBody = () => ({
  items: [{ productId: PRODUCT_A, quantity: 2 }],
  buyerName: 'Ana García',
  buyerEmail: 'ana@example.com',
});

async function transform(body: object): Promise<CreateOrderDto> {
  return (await pipe.transform(body, {
    type: 'body',
    metatype: CreateOrderDto,
  })) as CreateOrderDto;
}

async function errors(body: object): Promise<string[]> {
  try {
    await transform(body);
  } catch (error) {
    const response = (
      error as { getResponse: () => { message: string[] } }
    ).getResponse();
    return response.message;
  }
  throw new Error('Se esperaba un error de validación');
}

describe('CreateOrderDto', () => {
  it('acepta un body válido y normaliza los datos del comprador', async () => {
    const dto = await transform({
      ...validBody(),
      buyerName: '  Ana García ',
      buyerEmail: ' Ana@Example.COM ',
      buyerPhone: ' +54 11 5555-1234 ',
    });

    expect(dto).toEqual({
      items: [{ productId: PRODUCT_A, quantity: 2 }],
      buyerName: 'Ana García',
      buyerEmail: 'ana@example.com',
      buyerPhone: '+54 11 5555-1234',
    });
  });

  it.each([
    [
      'un precio en el ítem',
      { items: [{ productId: PRODUCT_A, quantity: 1, price: 1 }] },
      'items.0.property price should not exist',
    ],
    ['un total', { total: 1 }, 'property total should not exist'],
    ['un userId', { userId: PRODUCT_B }, 'property userId should not exist'],
    [
      'items vacío',
      { items: [] },
      'La orden tiene que tener al menos un producto',
    ],
    ['items que no es un array', { items: 'hola' }, 'items must be an array'],
    [
      'un producto repetido',
      {
        items: [
          { productId: PRODUCT_A, quantity: 1 },
          { productId: PRODUCT_A, quantity: 2 },
        ],
      },
      'Cada producto puede aparecer una sola vez en items',
    ],
    [
      'más de 50 ítems',
      {
        items: Array.from({ length: 51 }, () => ({
          productId: PRODUCT_A,
          quantity: 1,
        })),
      },
      'items must contain no more than 50 elements',
    ],
    [
      'un productId que no es UUID',
      { items: [{ productId: '123', quantity: 1 }] },
      'items.0.productId must be a UUID',
    ],
    [
      'cantidad 0',
      { items: [{ productId: PRODUCT_A, quantity: 0 }] },
      'items.0.quantity must not be less than 1',
    ],
    [
      'cantidad 100',
      { items: [{ productId: PRODUCT_A, quantity: 100 }] },
      'items.0.quantity must not be greater than 99',
    ],
    [
      'cantidad decimal',
      { items: [{ productId: PRODUCT_A, quantity: 1.5 }] },
      'items.0.quantity must be an integer number',
    ],
    ['un nombre vacío', { buyerName: '   ' }, 'buyerName should not be empty'],
    [
      'un email inválido',
      { buyerEmail: 'no-es-email' },
      'buyerEmail must be an email',
    ],
    [
      'un teléfono con letras',
      { buyerPhone: '11-ABCD-1234' },
      'buyerPhone solo admite dígitos, espacios y guiones (entre 6 y 20), con + opcional al principio',
    ],
  ])('rechaza %s', async (_case, override, message) => {
    expect(await errors({ ...validBody(), ...override })).toContain(message);
  });
});
