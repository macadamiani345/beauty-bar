import {
  BadRequestException,
  ConflictException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '../../generated/prisma/client';
import { OrderStatus } from '../../generated/prisma/enums';
import { PaymentGateway } from '../payments/payment-gateway';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrdersService } from './orders.service';

const RUBOR = 'b0000000-0000-4000-8000-000000000002';
const BASE = 'a0000000-0000-4000-8000-000000000001';
const USER_ID = '8b2f6a3e-1c4d-4e5f-9a7b-0c1d2e3f4a5b';

const dbProducts = [
  { id: RUBOR, name: 'Rubor líquido', price: new Prisma.Decimal('19.99') },
  { id: BASE, name: 'Base mate', price: new Prisma.Decimal('0.10') },
];

function createTxMock() {
  return {
    product: { findMany: jest.fn(), updateMany: jest.fn() },
    order: { create: jest.fn() },
  };
}

function createGatewayMock() {
  return {
    createCheckout: jest.fn().mockResolvedValue({
      preferenceId: 'pref-1',
      checkoutUrl: 'https://mp.test/checkout/pref-1',
    }),
  };
}

const buyer = {
  buyerName: 'Ana García',
  buyerEmail: 'ana@example.com',
};

describe('OrdersService.create', () => {
  let service: OrdersService;
  let tx: ReturnType<typeof createTxMock>;
  let gateway: ReturnType<typeof createGatewayMock>;

  beforeEach(async () => {
    tx = createTxMock();
    gateway = createGatewayMock();
    tx.product.findMany.mockResolvedValue(dbProducts);
    tx.product.updateMany.mockResolvedValue({ count: 1 });
    tx.order.create.mockImplementation(
      ({ data }: { data: Prisma.OrderUncheckedCreateInput }) => ({
        id: 'orden-1',
        status: OrderStatus.PENDING,
        total: data.total,
        buyerName: data.buyerName,
        buyerEmail: data.buyerEmail,
        buyerPhone: data.buyerPhone,
        createdAt: new Date('2026-08-10T12:00:00Z'),
        items: [],
      }),
    );
    const prisma = {
      $transaction: jest.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: prisma },
        { provide: PaymentGateway, useValue: gateway },
      ],
    }).compile();
    service = moduleRef.get(OrdersService);
  });

  const dto = (overrides: Partial<CreateOrderDto> = {}): CreateOrderDto => ({
    items: [
      { productId: RUBOR, quantity: 3 },
      { productId: BASE, quantity: 3 },
    ],
    ...buyer,
    ...overrides,
  });

  const createdData = () =>
    (
      tx.order.create.mock.calls[0] as [
        {
          data: {
            userId: string | null;
            total: Prisma.Decimal;
            buyerPhone: string | null;
            items: {
              create: {
                productId: string;
                quantity: number;
                unitPrice: Prisma.Decimal;
              }[];
            };
          };
        },
      ]
    )[0].data;

  it('calcula el total con los precios de la base, sin errores de redondeo', async () => {
    const result = await service.create(dto());

    // 19.99 × 3 + 0.10 × 3 = 60.27 (con number daría 60.269999999999996)
    expect(createdData().total.toString()).toBe('60.27');
    expect(result.total).toBe(60.27);
  });

  it('congela en cada ítem el precio actual del producto', async () => {
    await service.create(dto());

    expect(
      createdData().items.create.map((item) => ({
        ...item,
        unitPrice: item.unitPrice.toString(),
      })),
    ).toEqual([
      { productId: RUBOR, quantity: 3, unitPrice: '19.99' },
      { productId: BASE, quantity: 3, unitPrice: '0.1' },
    ]);
  });

  it('busca solo productos activos', async () => {
    await service.create(dto());

    expect(tx.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: [RUBOR, BASE] }, isActive: true },
      }),
    );
  });

  it('descuenta el stock con un update condicional, en orden de id', async () => {
    await service.create(dto());

    expect(tx.product.updateMany.mock.calls).toEqual([
      [
        {
          where: { id: BASE, isActive: true, stock: { gte: 3 } },
          data: { stock: { decrement: 3 } },
        },
      ],
      [
        {
          where: { id: RUBOR, isActive: true, stock: { gte: 3 } },
          data: { stock: { decrement: 3 } },
        },
      ],
    ]);
  });

  it('asocia la orden al usuario si hay sesión', async () => {
    await service.create(dto(), USER_ID);

    expect(createdData().userId).toBe(USER_ID);
  });

  it('crea la orden como invitado si no hay sesión', async () => {
    await service.create(dto());

    expect(createdData().userId).toBeNull();
    expect(createdData().buyerPhone).toBeNull();
  });

  it('responde 400 si algún producto no existe o está inactivo, sin tocar el stock', async () => {
    tx.product.findMany.mockResolvedValue([dbProducts[0]]);

    await expect(service.create(dto())).rejects.toThrow(
      new BadRequestException(
        `Estos productos no existen o no están disponibles: ${BASE}`,
      ),
    );
    expect(tx.product.updateMany).not.toHaveBeenCalled();
    expect(tx.order.create).not.toHaveBeenCalled();
  });

  it('responde 409 nombrando todos los productos sin stock, sin crear la orden', async () => {
    tx.product.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.create(dto())).rejects.toThrow(
      new ConflictException(
        'No hay stock suficiente de: Base mate, Rubor líquido',
      ),
    );
    expect(tx.order.create).not.toHaveBeenCalled();
  });

  describe('pago', () => {
    const createdOrder = {
      id: 'orden-1',
      status: OrderStatus.PENDING,
      total: new Prisma.Decimal('60.27'),
      buyerName: buyer.buyerName,
      buyerEmail: buyer.buyerEmail,
      buyerPhone: null,
      createdAt: new Date('2026-08-10T12:00:00Z'),
      items: [
        {
          quantity: 3,
          unitPrice: new Prisma.Decimal('19.99'),
          product: {
            id: RUBOR,
            name: 'Rubor líquido',
            slug: 'rubor',
            imageUrl: null,
          },
        },
      ],
    };

    beforeEach(() => {
      tx.order.create.mockResolvedValue(createdOrder);
      jest.spyOn(Logger.prototype, 'error').mockImplementation();
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('crea el pago con los datos de la orden guardada y devuelve paymentUrl', async () => {
      const result = await service.create(dto());

      expect(gateway.createCheckout).toHaveBeenCalledWith({
        orderId: 'orden-1',
        items: [
          {
            productId: RUBOR,
            name: 'Rubor líquido',
            quantity: 3,
            unitPrice: 19.99,
          },
        ],
        buyer: { name: 'Ana García', email: 'ana@example.com' },
        // createdAt + 30 minutos: el pago vence junto con la orden.
        expiresAt: new Date('2026-08-10T12:30:00Z'),
      });
      expect(result).toMatchObject({
        id: 'orden-1',
        total: 60.27,
        paymentUrl: 'https://mp.test/checkout/pref-1',
      });
    });

    it('si la pasarela falla, cancela la orden (libera el stock) y responde 503', async () => {
      gateway.createCheckout.mockRejectedValue(new Error('timeout'));
      const cancel = jest
        .spyOn(service, 'cancel')
        .mockResolvedValue({} as never);

      await expect(service.create(dto())).rejects.toThrow(
        new ServiceUnavailableException(
          'No se pudo iniciar el pago. Intentá de nuevo en unos minutos.',
        ),
      );
      expect(cancel).toHaveBeenCalledWith('orden-1');
    });

    it('responde 503 aunque tampoco se pueda cancelar (la cancela el vencimiento)', async () => {
      gateway.createCheckout.mockRejectedValue(new Error('timeout'));
      jest
        .spyOn(service, 'cancel')
        .mockRejectedValue(new Error('se cayó la base'));

      await expect(service.create(dto())).rejects.toThrow(
        ServiceUnavailableException,
      );
    });

    it('no crea el pago si la orden no se pudo crear', async () => {
      tx.product.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.create(dto())).rejects.toThrow(ConflictException);
      expect(gateway.createCheckout).not.toHaveBeenCalled();
    });
  });

  it('convierte los importes de la respuesta a number', async () => {
    tx.order.create.mockResolvedValue({
      id: 'orden-1',
      status: OrderStatus.PENDING,
      total: new Prisma.Decimal('73001.30'),
      buyerName: buyer.buyerName,
      buyerEmail: buyer.buyerEmail,
      buyerPhone: null,
      createdAt: new Date('2026-08-10T12:00:00Z'),
      items: [
        {
          quantity: 2,
          unitPrice: new Prisma.Decimal('36500.50'),
          product: {
            id: RUBOR,
            name: 'Rubor líquido',
            slug: 'rubor',
            imageUrl: null,
          },
        },
      ],
    });

    const result = await service.create(dto());

    expect(result.items).toEqual([
      {
        product: {
          id: RUBOR,
          name: 'Rubor líquido',
          slug: 'rubor',
          imageUrl: null,
        },
        quantity: 2,
        unitPrice: 36500.5,
        subtotal: 73001,
      },
    ]);
  });
});

describe('OrdersService.findByUser', () => {
  it('pagina las órdenes del usuario de la más nueva a la más vieja', async () => {
    const prisma = {
      order: {
        findMany: jest.fn().mockReturnValue('findMany'),
        count: jest.fn().mockReturnValue('count'),
      },
      $transaction: jest.fn().mockResolvedValue([
        [
          {
            id: 'orden-1',
            status: OrderStatus.PAID,
            total: new Prisma.Decimal('60.27'),
            buyerName: 'Ana García',
            buyerEmail: 'ana@example.com',
            buyerPhone: null,
            createdAt: new Date('2026-08-10T12:00:00Z'),
            items: [],
          },
        ],
        21,
      ]),
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: prisma },
        { provide: PaymentGateway, useValue: createGatewayMock() },
      ],
    }).compile();
    const service = moduleRef.get(OrdersService);

    const result = await service.findByUser(USER_ID, { page: 3, limit: 10 });

    expect(prisma.order.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: USER_ID },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: 20,
        take: 10,
      }),
    );
    expect(prisma.order.count).toHaveBeenCalledWith({
      where: { userId: USER_ID },
    });
    expect(result.data[0].total).toBe(60.27);
    expect(result.meta).toEqual({
      page: 3,
      limit: 10,
      total: 21,
      totalPages: 3,
    });
  });
});

describe('OrdersService: cambios de estado', () => {
  const ORDER_ID = 'c4a1e7d2-5b3f-4e8a-9c6d-1f2e3a4b5c6d';
  let service: OrdersService;
  let tx: {
    order: {
      updateMany: jest.Mock;
      findUnique: jest.Mock;
      findUniqueOrThrow: jest.Mock;
    };
    orderItem: { findMany: jest.Mock };
    product: { update: jest.Mock };
  };

  beforeEach(async () => {
    tx = {
      order: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          id: ORDER_ID,
          status: OrderStatus.CANCELLED,
          total: new Prisma.Decimal('100'),
          buyerName: 'Ana',
          buyerEmail: 'ana@example.com',
          buyerPhone: null,
          createdAt: new Date('2026-08-10T12:00:00Z'),
          items: [],
        }),
      },
      orderItem: {
        findMany: jest.fn().mockResolvedValue([
          { productId: BASE, quantity: 3 },
          { productId: RUBOR, quantity: 2 },
        ]),
      },
      product: { update: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: prisma },
        { provide: PaymentGateway, useValue: createGatewayMock() },
      ],
    }).compile();
    service = moduleRef.get(OrdersService);
  });

  describe('cancel', () => {
    it('cancela solo si está PENDING y devuelve el stock de cada ítem', async () => {
      const result = await service.cancel(ORDER_ID);

      expect(tx.order.updateMany).toHaveBeenCalledWith({
        where: { id: ORDER_ID, status: { in: [OrderStatus.PENDING] } },
        data: { status: OrderStatus.CANCELLED },
      });
      expect(tx.product.update.mock.calls).toEqual([
        [{ where: { id: BASE }, data: { stock: { increment: 3 } } }],
        [{ where: { id: RUBOR }, data: { stock: { increment: 2 } } }],
      ]);
      expect(result.status).toBe(OrderStatus.CANCELLED);
    });

    it('responde 409 sin devolver stock si la orden ya no está PENDING', async () => {
      tx.order.updateMany.mockResolvedValue({ count: 0 });
      tx.order.findUnique.mockResolvedValue({ status: OrderStatus.PAID });

      await expect(service.cancel(ORDER_ID)).rejects.toThrow(
        new ConflictException(
          'No se puede pasar una orden de PAID a CANCELLED',
        ),
      );
      expect(tx.product.update).not.toHaveBeenCalled();
    });

    it('avisa si la orden ya estaba cancelada', async () => {
      tx.order.updateMany.mockResolvedValue({ count: 0 });
      tx.order.findUnique.mockResolvedValue({ status: OrderStatus.CANCELLED });

      await expect(service.cancel(ORDER_ID)).rejects.toThrow(
        new ConflictException('La orden ya está en estado CANCELLED'),
      );
      expect(tx.product.update).not.toHaveBeenCalled();
    });

    it('responde 404 si la orden no existe', async () => {
      tx.order.updateMany.mockResolvedValue({ count: 0 });
      tx.order.findUnique.mockResolvedValue(null);

      await expect(service.cancel(ORDER_ID)).rejects.toThrow(
        new NotFoundException(`No existe la orden con id ${ORDER_ID}`),
      );
    });
  });

  describe('updateStatus', () => {
    it.each([
      [OrderStatus.SHIPPED, [OrderStatus.PAID]],
      [OrderStatus.DELIVERED, [OrderStatus.SHIPPED]],
    ])('pasa a %s solo desde %j, sin tocar el stock', async (status, from) => {
      await service.updateStatus(ORDER_ID, status);

      expect(tx.order.updateMany).toHaveBeenCalledWith({
        where: { id: ORDER_ID, status: { in: from } },
        data: { status },
      });
      expect(tx.product.update).not.toHaveBeenCalled();
    });

    it('CANCELLED pasa por cancel y devuelve el stock', async () => {
      await service.updateStatus(ORDER_ID, OrderStatus.CANCELLED);

      expect(tx.product.update).toHaveBeenCalledTimes(2);
    });

    it('rechaza PAID con 400', async () => {
      await expect(
        service.updateStatus(ORDER_ID, OrderStatus.PAID),
      ).rejects.toThrow(BadRequestException);
      expect(tx.order.updateMany).not.toHaveBeenCalled();
    });

    it('responde 409 con una transición inválida', async () => {
      tx.order.updateMany.mockResolvedValue({ count: 0 });
      tx.order.findUnique.mockResolvedValue({ status: OrderStatus.PENDING });

      await expect(
        service.updateStatus(ORDER_ID, OrderStatus.DELIVERED),
      ).rejects.toThrow(
        new ConflictException(
          'No se puede pasar una orden de PENDING a DELIVERED',
        ),
      );
    });
  });
});

describe('OrdersService.findExpiredPendingIds', () => {
  it('busca las PENDING creadas hace más de 30 minutos, las más viejas primero', async () => {
    const prisma = {
      order: {
        findMany: jest.fn().mockResolvedValue([{ id: 'a' }, { id: 'b' }]),
      },
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: prisma },
        { provide: PaymentGateway, useValue: createGatewayMock() },
      ],
    }).compile();
    const service = moduleRef.get(OrdersService);

    const ids = await service.findExpiredPendingIds(
      new Date('2026-08-10T12:00:00Z'),
    );

    expect(ids).toEqual(['a', 'b']);
    expect(prisma.order.findMany).toHaveBeenCalledWith({
      where: {
        status: OrderStatus.PENDING,
        createdAt: { lt: new Date('2026-08-10T11:30:00Z') },
      },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });
  });
});

describe('OrdersService: vistas de admin', () => {
  const ORDER_ID = 'c4a1e7d2-5b3f-4e8a-9c6d-1f2e3a4b5c6d';
  const adminOrder = {
    id: ORDER_ID,
    status: OrderStatus.PAID,
    total: new Prisma.Decimal('60.27'),
    buyerName: 'Ana García',
    buyerEmail: 'ana@example.com',
    buyerPhone: null,
    createdAt: new Date('2026-08-10T12:00:00Z'),
    updatedAt: new Date('2026-08-10T12:05:00Z'),
    userId: null,
    paymentId: '123456',
    paymentStatus: 'approved',
    items: [],
  };
  let service: OrdersService;
  let prisma: {
    order: { findMany: jest.Mock; count: jest.Mock; findUnique: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      order: {
        findMany: jest.fn().mockResolvedValue([adminOrder]),
        count: jest.fn().mockResolvedValue(1),
        findUnique: jest.fn(),
      },
      $transaction: jest.fn((queries: Promise<unknown>[]) =>
        Promise.all(queries),
      ),
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: prisma },
        { provide: PaymentGateway, useValue: createGatewayMock() },
      ],
    }).compile();
    service = moduleRef.get(OrdersService);
  });

  it('findAll filtra por estado y por parte del email del comprador', async () => {
    await service.findAll({
      page: 1,
      limit: 12,
      status: OrderStatus.PAID,
      email: 'ANA@',
    });

    expect(prisma.order.count).toHaveBeenCalledWith({
      where: {
        status: OrderStatus.PAID,
        buyerEmail: { contains: 'ANA@', mode: 'insensitive' },
      },
    });
  });

  it('findAll sin filtros lista todas e incluye los datos del pago', async () => {
    const result = await service.findAll({ page: 1, limit: 12 });

    expect(prisma.order.count).toHaveBeenCalledWith({ where: {} });
    expect(result.data[0]).toMatchObject({
      userId: null,
      paymentId: '123456',
      paymentStatus: 'approved',
      total: 60.27,
    });
  });

  it('findOne responde 404 si la orden no existe', async () => {
    prisma.order.findUnique.mockResolvedValue(null);

    await expect(service.findOne(ORDER_ID)).rejects.toThrow(
      new NotFoundException(`No existe la orden con id ${ORDER_ID}`),
    );
  });
});
