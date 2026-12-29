import { pino } from "pino";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";

const { port, webOrigin, logLevel } = loadConfig(process.env);
const logger = pino({ level: logLevel });

createApp({ logger, webOrigin }).listen(port, (error) => {
  if (error) throw error;
  logger.info(`API em http://localhost:${port}`);
});
