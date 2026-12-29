import { pino } from "pino";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createPrismaClient } from "./db/create-prisma-client.js";
import { HttpPaymentGateway } from "./gateway/http-payment-gateway.js";

const config = loadConfig(process.env);
const logger = pino({ level: config.logLevel });
const prisma = createPrismaClient(config.databaseUrl);
const gateway = new HttpPaymentGateway(config.gateway);

const app = createApp({
  prisma,
  logger,
  gateway,
  webOrigin: config.webOrigin,
  paymentWebhookSecret: config.paymentWebhookSecret,
  paymentSandboxControls: config.paymentSandboxControls,
  trustProxyHops: config.trustProxyHops,
});

app.listen(config.port, (error) => {
  if (error) throw error;
  logger.info(`API em http://localhost:${config.port}`);
});
