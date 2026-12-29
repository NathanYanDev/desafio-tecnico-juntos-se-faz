import { createPrismaClient } from "../create-prisma-client.js";
import { products } from "./products.js";
import { seedProducts } from "./seed-products.js";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL não definida. Copie .env.example para .env");

const prisma = createPrismaClient(databaseUrl);
try {
  await seedProducts(prisma, products);
  console.log(`Seed concluído: ${products.length} produtos`);
} finally {
  await prisma.$disconnect();
}
