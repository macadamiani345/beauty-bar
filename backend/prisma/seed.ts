import 'dotenv/config';
import { PrismaClient } from '../generated/prisma/client';

const prisma = new PrismaClient();

type CategorySeed = { name: string; slug: string };

type ProductSeed = {
  name: string;
  slug: string;
  brand: string;
  description: string;
  price: string;
  stock: number;
  categories: string[];
};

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
    name: 'Base líquida acabado mate',
    slug: 'base-liquida-acabado-mate',
    brand: 'Maybelline',
    description:
      'Base de cobertura media a alta con acabado mate, ideal para piel mixta a grasa. Controla el brillo hasta 12 horas.',
    price: '18900.00',
    stock: 40,
    categories: ['bases'],
  },
  {
    name: 'Base sérum luminosa',
    slug: 'base-serum-luminosa',
    brand: "L'Oréal Paris",
    description:
      'Base liviana con ácido hialurónico, cobertura ligera y acabado natural luminoso.',
    price: '24500.00',
    stock: 25,
    categories: ['bases'],
  },
  {
    name: 'Base en barra multiuso',
    slug: 'base-en-barra-multiuso',
    brand: 'NYX Professional Makeup',
    description:
      'Base en formato stick para cobertura localizada o total. También sirve como corrector.',
    price: '21300.00',
    stock: 18,
    categories: ['bases', 'correctores'],
  },
  {
    name: 'BB cream con FPS 30',
    slug: 'bb-cream-fps-30',
    brand: 'Garnier',
    description:
      'Crema con color que hidrata, unifica el tono y protege del sol. Cobertura ligera para el día a día.',
    price: '12800.00',
    stock: 60,
    categories: ['bases'],
  },

  // Bronzers
  {
    name: 'Polvo bronceador terracota',
    slug: 'polvo-bronceador-terracota',
    brand: 'Essence',
    description:
      'Bronzer compacto de tono cálido y acabado satinado, fácil de difuminar.',
    price: '9600.00',
    stock: 50,
    categories: ['bronzers'],
  },
  {
    name: 'Bronzer en crema',
    slug: 'bronzer-en-crema',
    brand: 'Rare Beauty',
    description:
      'Textura cremosa que se funde con la piel para un efecto bronceado natural.',
    price: '38700.00',
    stock: 12,
    categories: ['bronzers'],
  },
  {
    name: 'Paleta de contorno e iluminación',
    slug: 'paleta-contorno-iluminacion',
    brand: 'Revolution',
    description:
      'Seis tonos para esculpir, dar calidez e iluminar el rostro en una sola paleta.',
    price: '19900.00',
    stock: 22,
    categories: ['bronzers', 'correctores'],
  },
  {
    name: 'Stick de contorno',
    slug: 'stick-de-contorno',
    brand: 'Fenty Beauty',
    description:
      'Contorno en barra de tono neutro con acabado mate, ideal para definir pómulos y mandíbula.',
    price: '42000.00',
    stock: 0,
    categories: ['bronzers'],
  },

  // Correctores
  {
    name: 'Corrector de ojeras alta cobertura',
    slug: 'corrector-ojeras-alta-cobertura',
    brand: 'Maybelline',
    description:
      'Corrector líquido con aplicador esponja que cubre ojeras e imperfecciones sin marcar líneas.',
    price: '14200.00',
    stock: 55,
    categories: ['correctores'],
  },
  {
    name: 'Corrector de color verde',
    slug: 'corrector-de-color-verde',
    brand: 'NYX Professional Makeup',
    description: 'Neutraliza rojeces y granitos antes de aplicar la base.',
    price: '8900.00',
    stock: 30,
    categories: ['correctores'],
  },
  {
    name: 'Corrector cremoso hidratante',
    slug: 'corrector-cremoso-hidratante',
    brand: 'e.l.f. Cosmetics',
    description:
      'Fórmula cremosa con hidratación prolongada y acabado natural.',
    price: '11500.00',
    stock: 35,
    categories: ['correctores'],
  },
  {
    name: 'Paleta correctora de 5 tonos',
    slug: 'paleta-correctora-5-tonos',
    brand: 'Catrice',
    description:
      'Tonos correctores y neutros para corregir el color y matizar imperfecciones.',
    price: '13400.00',
    stock: 8,
    categories: ['correctores'],
  },

  // Rubores
  {
    name: 'Rubor líquido rosa',
    slug: 'rubor-liquido-rosa',
    brand: 'Rare Beauty',
    description:
      'Rubor líquido de alta pigmentación: una gota alcanza para un color natural y luminoso.',
    price: '36500.00',
    stock: 15,
    categories: ['rubores'],
  },
  {
    name: 'Rubor compacto durazno',
    slug: 'rubor-compacto-durazno',
    brand: 'Essence',
    description:
      'Rubor en polvo de tono durazno con acabado satinado, fácil de construir.',
    price: '7800.00',
    stock: 45,
    categories: ['rubores'],
  },
  {
    name: 'Rubor en crema multiuso',
    slug: 'rubor-en-crema-multiuso',
    brand: 'Milani',
    description:
      'Rubor en crema para mejillas y labios. Se aplica con los dedos y deja un acabado jugoso.',
    price: '16700.00',
    stock: 20,
    categories: ['rubores'],
  },
  {
    name: 'Dúo de rubor y bronzer',
    slug: 'duo-rubor-bronzer',
    brand: 'Physicians Formula',
    description:
      'Dos tonos complementarios en un compacto: rubor rosado y bronzer cálido.',
    price: '22800.00',
    stock: 10,
    categories: ['rubores', 'bronzers'],
  },

  // Sombras
  {
    name: 'Paleta de sombras nude',
    slug: 'paleta-sombras-nude',
    brand: 'Revolution',
    description:
      'Dieciocho tonos neutros entre mates y satinados para looks de día y de noche.',
    price: '21900.00',
    stock: 28,
    categories: ['sombras'],
  },
  {
    name: 'Sombra líquida glitter',
    slug: 'sombra-liquida-glitter',
    brand: 'NYX Professional Makeup',
    description: 'Sombra líquida con brillo de larga duración y secado rápido.',
    price: '10900.00',
    stock: 33,
    categories: ['sombras'],
  },
  {
    name: 'Paleta de sombras cálidas',
    slug: 'paleta-sombras-calidas',
    brand: 'Morphe',
    description:
      'Paleta de 35 tonos cálidos con alta pigmentación, del naranja al bordó.',
    price: '45900.00',
    stock: 6,
    categories: ['sombras'],
  },
  {
    name: 'Sombra en barra',
    slug: 'sombra-en-barra',
    brand: 'Catrice',
    description:
      'Sombra en stick cremosa, resistente al agua, que se aplica directo sobre el párpado.',
    price: '9200.00',
    stock: 40,
    categories: ['sombras'],
  },
];

async function main() {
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

  for (const { categories: categorySlugs, ...product } of products) {
    const links = categorySlugs.map((slug) => {
      const categoryId = categoryIdBySlug.get(slug);
      if (categoryId === undefined) {
        throw new Error(`Categoría inexistente "${slug}" en ${product.slug}`);
      }
      return { categoryId };
    });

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

  console.log(
    `Seed completo: ${categories.length} categorías, ${products.length} productos.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
