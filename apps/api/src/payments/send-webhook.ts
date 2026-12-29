import { loadConfig } from "../config.js";
import { signWebhook } from "./webhook-signature.js";

// Faz o papel do gateway, que não envia eventos: assina um evento e o entrega à API local.

const [gatewayPaymentId, status] = process.argv.slice(2);
if (!gatewayPaymentId || !status) {
  console.error("Uso: pnpm --filter @loja/api webhook:send <ID do gateway> <status>");
  process.exit(1);
}

const { port, paymentWebhookSecret } = loadConfig(process.env);
const body = JSON.stringify({ gatewayPaymentId, status });

const response = await fetch(`http://localhost:${port}/webhooks/payments`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-Webhook-Signature": signWebhook(paymentWebhookSecret, body),
  },
  body,
});

console.log(`${response.status} ${await response.text()}`);
if (!response.ok) process.exitCode = 1;
