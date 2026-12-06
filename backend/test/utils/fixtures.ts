import type { PrismaClient } from '../../generated/prisma/client';

type ProductFixture = {
  name: string;
  slug: string;
  price: number;
  stock: number;
  createdAt: Date;
  isActive?: boolean;
  categoryIds: number[];
};

/**
 * Carga un catálogo chico y conocido para los e2e.
 * Los createdAt son fijos para que el orden del listado (más nuevos primero) sea predecible.
 * Activos, del más nuevo al más viejo:
 *   Base líquida mate, Base en barra, Rubor líquido rosa, Rubor compacto durazno, Corrector de ojeras.
 * Inactivo: Base discontinuada (es el más nuevo, pero no debe aparecer).
 */
export async function seedCatalog(prisma: PrismaClient) {
  const bases = await prisma.category.create({
    data: { name: 'Bases', slug: 'bases' },
  });
  const rubores = await prisma.category.create({
    data: { name: 'Rubores', slug: 'rubores' },
  });
  const correctores = await prisma.category.create({
    data: { name: 'Correctores', slug: 'correctores' },
  });

  const createProduct = ({ categoryIds, ...data }: ProductFixture) =>
    prisma.product.create({
      data: {
        ...data,
        categories: {
          create: categoryIds.map((categoryId) => ({ categoryId })),
        },
      },
    });

  const day = (n: number) => new Date(`2026-01-0${n}T12:00:00Z`);

  const products = {
    correctorOjeras: await createProduct({
      name: 'Corrector de ojeras',
      slug: 'corrector-de-ojeras',
      price: 14200,
      stock: 55,
      createdAt: day(1),
      categoryIds: [correctores.id],
    }),
    ruborCompacto: await createProduct({
      name: 'Rubor compacto durazno',
      slug: 'rubor-compacto-durazno',
      price: 7800,
      stock: 45,
      createdAt: day(2),
      categoryIds: [rubores.id],
    }),
    ruborLiquido: await createProduct({
      name: 'Rubor líquido rosa',
      slug: 'rubor-liquido-rosa',
      price: 36500.5,
      stock: 15,
      createdAt: day(3),
      categoryIds: [rubores.id],
    }),
    baseBarra: await createProduct({
      name: 'Base en barra',
      slug: 'base-en-barra',
      price: 21300,
      stock: 18,
      createdAt: day(4),
      categoryIds: [bases.id, correctores.id],
    }),
    baseLiquida: await createProduct({
      name: 'Base líquida mate',
      slug: 'base-liquida-mate',
      price: 18900,
      stock: 40,
      createdAt: day(5),
      categoryIds: [bases.id],
    }),
    baseDiscontinuada: await createProduct({
      name: 'Base discontinuada',
      slug: 'base-discontinuada',
      price: 9900,
      stock: 0,
      createdAt: day(6),
      isActive: false,
      categoryIds: [bases.id],
    }),
  };

  return { categories: { bases, rubores, correctores }, products };
}
