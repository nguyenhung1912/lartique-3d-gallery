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
        description: print.description,
      },
      create: {
        id: print.id,
        title: print.title,
        artist: print.artist,
        year: print.year,
        price: print.price,
        description: print.description,
        stock: 50,
        isActive: true,
      },
    });
  }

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
