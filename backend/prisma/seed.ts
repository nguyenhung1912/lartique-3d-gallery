import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { CURRENCIES_DATA, PRINTS_DATA } from '../src/data/printsData.js';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Zestwell catalog into Neon PostgreSQL...');

  for (const print of PRINTS_DATA) {
    await prisma.print.upsert({
      where: { id: print.id },
      update: {
        title: print.title,
        artist: print.artist,
        year: print.year,
        price: print.price,
        category: print.category,
        description: print.description,
        imageUrl: print.imageUrl ?? null,
      },
      create: {
        id: print.id,
        title: print.title,
        artist: print.artist,
        year: print.year,
        price: print.price,
        category: print.category,
        description: print.description,
        imageUrl: print.imageUrl ?? null,
        stock: 50,
        isActive: true,
      },
    });
  }

  // Remove deprecated currencies not in CURRENCIES_DATA (e.g., GBP)
  await prisma.currency.deleteMany({
    where: {
      code: {
        notIn: Object.keys(CURRENCIES_DATA),
      },
    },
  });

  for (const currency of Object.values(CURRENCIES_DATA)) {
    await prisma.currency.upsert({
      where: { code: currency.code },
      update: {
        symbol: currency.symbol,
        rate: currency.rate,
      },
      create: {
        code: currency.code,
        symbol: currency.symbol,
        rate: currency.rate,
      },
    });
  }

  const printCount = await prisma.print.count();
  const currencyCount = await prisma.currency.count();
  console.log(`Seed complete: ${printCount} prints, ${currencyCount} currencies.`);
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
