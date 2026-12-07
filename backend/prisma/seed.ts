import 'dotenv/config';
import { isEmail } from 'class-validator';
import { PrismaClient } from '../generated/prisma/client';
import { Role } from '../generated/prisma/enums';
import {
  hashPassword,
  PASSWORD_MAX_BYTES,
  PASSWORD_MIN_LENGTH,
} from '../src/auth/password';

const prisma = new PrismaClient();

type CategorySeed = { name: string; slug: string };

/**
 * Catálogo del proyecto original (Firestore). Las imágenes se sirven desde
 * frontend/public/products hasta que se migren a Supabase Storage.
 */
type ProductSeed = {
  name: string;
  slug: string;
  brand: string;
  price: string;
  stock: number;
  imageUrl: string;
  categories: string[];
  /** Marcado como "nuevo" en el proyecto original. */
  isNew?: boolean;
};

/**
 * Productos de ejemplo de una versión anterior del seed. Si siguen en la base
 * se desactivan (baja lógica) en lugar de borrarse, porque pueden estar en
 * órdenes.
 */
const legacyProductSlugs = [
  'base-liquida-acabado-mate',
  'base-serum-luminosa',
  'base-en-barra-multiuso',
  'bb-cream-fps-30',
  'polvo-bronceador-terracota',
  'bronzer-en-crema',
  'paleta-contorno-iluminacion',
  'stick-de-contorno',
  'corrector-ojeras-alta-cobertura',
  'corrector-de-color-verde',
  'corrector-cremoso-hidratante',
  'paleta-correctora-5-tonos',
  'rubor-liquido-rosa',
  'rubor-compacto-durazno',
  'rubor-en-crema-multiuso',
  'duo-rubor-bronzer',
  'paleta-sombras-nude',
  'sombra-liquida-glitter',
  'paleta-sombras-calidas',
  'sombra-en-barra',
];

/**
 * El catálogo se ordena por fecha de alta, así que los productos "nuevos"
 * reciben una fecha más reciente que el resto para aparecer primero.
 */
const NEW_PRODUCT_DATE = new Date('2026-12-01T00:00:00Z');
const PRODUCT_DATE = new Date('2026-11-01T00:00:00Z');

const categories: CategorySeed[] = [
  { name: 'Bases', slug: 'bases' },
  { name: 'Bronzers', slug: 'bronzers' },
  { name: 'Correctores', slug: 'correctores' },
  { name: 'Rubores', slug: 'rubores' },
  { name: 'Sombras', slug: 'sombras' },
];

const products: ProductSeed[] = [
  // Bases
  {
    name: 'Base Flawless Filter',
    slug: 'charlotte-tilbury-base-flawless-filter',
    brand: 'Charlotte Tilbury',
    price: '49.00',
    stock: 10,
    imageUrl: '/products/bases/baseCT.webp',
    categories: ['bases'],
  },
  {
    name: 'Base Airbrush Flawless',
    slug: 'charlotte-tilbury-base-airbrush-flawless',
    brand: 'Charlotte Tilbury',
    price: '46.00',
    stock: 10,
    imageUrl: '/products/bases/baseCT2.webp',
    categories: ['bases'],
  },
  {
    name: 'Base Backstage Face & Body',
    slug: 'dior-beauty-base-backstage-face-body',
    brand: 'Dior Beauty',
    price: '45.00',
    stock: 10,
    imageUrl: '/products/bases/basedior.webp',
    categories: ['bases'],
    isNew: true,
  },
  {
    name: 'Base Forever Skin Glow',
    slug: 'dior-beauty-base-forever-skin-glow',
    brand: 'Dior Beauty',
    price: '55.00',
    stock: 10,
    imageUrl: '/products/bases/basedior2.webp',
    categories: ['bases'],
  },
  {
    name: 'Base SurrealSkin',
    slug: 'make-up-by-mario-base-surrealskin',
    brand: 'Make-Up by Mario',
    price: '42.00',
    stock: 10,
    imageUrl: '/products/bases/basemario.webp',
    categories: ['bases'],
  },
  {
    name: 'Base Skin Finish',
    slug: 'patrick-ta-base-skin-finish',
    brand: 'Patrick Ta',
    price: '52.00',
    stock: 10,
    imageUrl: '/products/bases/basePT.webp',
    categories: ['bases'],
  },
  {
    name: 'Base Liquid Touch',
    slug: 'rare-beauty-base-liquid-touch',
    brand: 'Rare Beauty',
    price: '30.00',
    stock: 10,
    imageUrl: '/products/bases/baseRB2.webp',
    categories: ['bases'],
  },
  // Bronzers
  {
    name: 'Bronzer Beautiful Skin',
    slug: 'charlotte-tilbury-bronzer-beautiful-skin',
    brand: 'Charlotte Tilbury',
    price: '58.00',
    stock: 10,
    imageUrl: '/products/bronzers/bronzerCT.webp',
    categories: ['bronzers'],
    isNew: true,
  },
  {
    name: 'Bronzer Forever Natural',
    slug: 'dior-beauty-bronzer-forever-natural',
    brand: 'Dior Beauty',
    price: '50.00',
    stock: 10,
    imageUrl: '/products/bronzers/bronzerdior.webp',
    categories: ['bronzers'],
  },
  {
    name: 'Bronzer SoftSculpt',
    slug: 'make-up-by-mario-bronzer-softsculpt',
    brand: 'Make-Up by Mario',
    price: '36.00',
    stock: 10,
    imageUrl: '/products/bronzers/bronzermario3.webp',
    categories: ['bronzers'],
  },
  {
    name: 'Bronzer SoftSculpt Stick',
    slug: 'make-up-by-mario-bronzer-softsculpt-stick',
    brand: 'Make-Up by Mario',
    price: '34.00',
    stock: 10,
    imageUrl: '/products/bronzers/bronzermario.webp',
    categories: ['bronzers'],
  },
  {
    name: 'Bronzer Warm Wishes',
    slug: 'rare-beauty-bronzer-warm-wishes',
    brand: 'Rare Beauty',
    price: '28.00',
    stock: 10,
    imageUrl: '/products/bronzers/bronzerRB2.webp',
    categories: ['bronzers'],
  },
  {
    name: 'Bronzer Stick Good Energy',
    slug: 'rare-beauty-bronzer-stick-good-energy',
    brand: 'Rare Beauty',
    price: '28.00',
    stock: 10,
    imageUrl: '/products/bronzers/bronzerRB.webp',
    categories: ['bronzers'],
  },
  // Correctores
  {
    name: 'Corrector Beautiful Skin',
    slug: 'charlotte-tilbury-corrector-beautiful-skin',
    brand: 'Charlotte Tilbury',
    price: '35.00',
    stock: 10,
    imageUrl: '/products/correctores/correctorCT.webp',
    categories: ['correctores'],
  },
  {
    name: 'Corrector Backstage',
    slug: 'dior-beauty-corrector-backstage',
    brand: 'Dior Beauty',
    price: '32.00',
    stock: 10,
    imageUrl: '/products/correctores/correctordior.webp',
    categories: ['correctores'],
  },
  {
    name: 'Corrector Forever Skin',
    slug: 'dior-beauty-corrector-forever-skin',
    brand: 'Dior Beauty',
    price: '40.00',
    stock: 10,
    imageUrl: '/products/correctores/correctordior2.webp',
    categories: ['correctores'],
  },
  {
    name: 'Corrector SurrealSkin',
    slug: 'make-up-by-mario-corrector-surrealskin',
    brand: 'Make-Up by Mario',
    price: '29.00',
    stock: 10,
    imageUrl: '/products/correctores/correctormario.webp',
    categories: ['correctores'],
    isNew: true,
  },
  {
    name: 'Corrector Liquid Touch',
    slug: 'rare-beauty-corrector-liquid-touch',
    brand: 'Rare Beauty',
    price: '24.00',
    stock: 10,
    imageUrl: '/products/correctores/correctorRB.webp',
    categories: ['correctores'],
  },
  // Rubores
  {
    name: 'Rubor Matte Beauty',
    slug: 'charlotte-tilbury-rubor-matte-beauty',
    brand: 'Charlotte Tilbury',
    price: '42.00',
    stock: 10,
    imageUrl: '/products/rubores/ruborCT.webp',
    categories: ['rubores'],
    isNew: true,
  },
  {
    name: 'Rubor Rosy Glow',
    slug: 'dior-beauty-rubor-rosy-glow',
    brand: 'Dior Beauty',
    price: '40.00',
    stock: 10,
    imageUrl: '/products/rubores/rubordior.webp',
    categories: ['rubores'],
  },
  {
    name: 'Rubor Soft Pop Powder',
    slug: 'make-up-by-mario-rubor-soft-pop-powder',
    brand: 'Make-Up by Mario',
    price: '30.00',
    stock: 10,
    imageUrl: '/products/rubores/rubormario2.webp',
    categories: ['rubores'],
  },
  {
    name: 'Rubor Soft Pop Plumping',
    slug: 'make-up-by-mario-rubor-soft-pop-plumping',
    brand: 'Make-Up by Mario',
    price: '30.00',
    stock: 10,
    imageUrl: '/products/rubores/rubormario3.webp',
    categories: ['rubores'],
  },
  {
    name: 'Rubor Soft Pop Stick',
    slug: 'make-up-by-mario-rubor-soft-pop-stick',
    brand: 'Make-Up by Mario',
    price: '32.00',
    stock: 10,
    imageUrl: '/products/rubores/rubormario.webp',
    categories: ['rubores'],
  },
  {
    name: 'Rubor Líquido Soft Pinch',
    slug: 'rare-beauty-rubor-liquido-soft-pinch',
    brand: 'Rare Beauty',
    price: '25.00',
    stock: 10,
    imageUrl: '/products/rubores/ruborRB.webp',
    categories: ['rubores'],
  },
  {
    name: 'Rubor Melting Blush',
    slug: 'rare-beauty-rubor-melting-blush',
    brand: 'Rare Beauty',
    price: '24.00',
    stock: 10,
    imageUrl: '/products/rubores/ruborRB2.webp',
    categories: ['rubores'],
  },
  // Sombras
  {
    name: 'Paleta Luxury Palette',
    slug: 'charlotte-tilbury-paleta-luxury-palette',
    brand: 'Charlotte Tilbury',
    price: '55.00',
    stock: 10,
    imageUrl: '/products/sombras/sombrasCT.webp',
    categories: ['sombras'],
  },
  {
    name: 'Paleta 5 Couleurs',
    slug: 'dior-beauty-paleta-5-couleurs',
    brand: 'Dior Beauty',
    price: '65.00',
    stock: 10,
    imageUrl: '/products/sombras/sombrasdior.webp',
    categories: ['sombras'],
  },
  {
    name: 'Sombra Master Mattes',
    slug: 'make-up-by-mario-sombra-master-mattes',
    brand: 'Make-Up by Mario',
    price: '59.00',
    stock: 10,
    imageUrl: '/products/sombras/sombrasmario.webp',
    categories: ['sombras'],
  },
  {
    name: 'Sombras Major Dimension III',
    slug: 'patrick-ta-sombras-major-dimension-iii',
    brand: 'Patrick Ta',
    price: '70.00',
    stock: 10,
    imageUrl: '/products/sombras/sombrasPT.webp',
    categories: ['sombras'],
    isNew: true,
  },
  {
    name: 'Sombras Major Dimension II',
    slug: 'patrick-ta-sombras-major-dimension-ii',
    brand: 'Patrick Ta',
    price: '70.00',
    stock: 10,
    imageUrl: '/products/sombras/sombrasPT2.webp',
    categories: ['sombras'],
  },
];

async function main() {
  // Primero se valida la configuración del admin: si está mal, no se escribe nada.
  const admin = readAdminConfig();

  for (const category of categories) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: { name: category.name },
      create: category,
    });
  }

  const categoryIdBySlug = new Map(
    (await prisma.category.findMany()).map((c) => [c.slug, c.id]),
  );

  for (const { categories: categorySlugs, isNew, ...fields } of products) {
    const links = categorySlugs.map((slug) => {
      const categoryId = categoryIdBySlug.get(slug);
      if (categoryId === undefined) {
        throw new Error(`Categoría inexistente "${slug}" en ${fields.slug}`);
      }
      return { categoryId };
    });
    const product = {
      ...fields,
      isActive: true,
      createdAt: isNew ? NEW_PRODUCT_DATE : PRODUCT_DATE,
    };

    await prisma.product.upsert({
      where: { slug: product.slug },
      update: {
        ...product,
        categories: { deleteMany: {}, create: links },
      },
      create: {
        ...product,
        categories: { create: links },
      },
    });
  }

  const { count: deactivated } = await prisma.product.updateMany({
    where: { slug: { in: legacyProductSlugs }, isActive: true },
    data: { isActive: false },
  });

  console.log(
    `Seed completo: ${categories.length} categorías, ${products.length} productos` +
      (deactivated > 0
        ? ` (${deactivated} productos de ejemplo anteriores desactivados).`
        : '.'),
  );

  if (admin) {
    await seedAdmin(admin);
  } else {
    console.log(
      'ADMIN_EMAIL y ADMIN_PASSWORD no están definidas: no se crea ningún admin.',
    );
  }
}

type AdminConfig = { email: string; password: string };

/**
 * Lee y valida ADMIN_EMAIL y ADMIN_PASSWORD antes de escribir nada en la base.
 * Devuelve null si no están definidas (no se crea ningún admin).
 */
function readAdminConfig(): AdminConfig | null {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email && !password) {
    return null;
  }
  if (!email || !password) {
    throw new Error(
      'Definí ADMIN_EMAIL y ADMIN_PASSWORD juntas, o ninguna de las dos.',
    );
  }
  if (!isEmail(email)) {
    throw new Error('ADMIN_EMAIL no es un email válido.');
  }
  if (
    password.length < PASSWORD_MIN_LENGTH ||
    Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES
  ) {
    throw new Error(
      `ADMIN_PASSWORD tiene que tener al menos ${PASSWORD_MIN_LENGTH} caracteres y no superar los ${PASSWORD_MAX_BYTES} bytes.`,
    );
  }
  return { email, password };
}

/** Crea el admin, o actualiza uno existente (rol y contraseña). Nunca muestra la contraseña. */
async function seedAdmin({ email, password }: AdminConfig) {
  const passwordHash = await hashPassword(password);
  const existing = await prisma.user.findUnique({ where: { email } });

  await prisma.user.upsert({
    where: { email },
    update: { role: Role.ADMIN, passwordHash },
    create: {
      email,
      passwordHash,
      firstName: 'Admin',
      lastName: 'Beauty Bar',
      role: Role.ADMIN,
    },
  });

  console.log(
    existing
      ? `Admin actualizado: ${email} (rol ADMIN y contraseña de ADMIN_PASSWORD).`
      : `Admin creado: ${email}.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
