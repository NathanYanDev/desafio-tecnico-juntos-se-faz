import { pino } from "pino";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createPrismaClient } from "./db/create-prisma-client.js";

const { port, databaseUrl, webOrigin, logLevel } = loadConfig(process.env);
const logger = pino({ level: logLevel });
const prisma = createPrismaClient(databaseUrl);

createApp({ prisma, logger, webOrigin }).listen(port, (error) => {
  if (error) throw error;
  logger.info(`API em http://localhost:${port}`);
});
