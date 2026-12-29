import { basePath, createApp } from "./app.js";
import { loadConfig } from "./config.js";

const config = loadConfig(process.env);

createApp(config).listen(config.port, (error) => {
  if (error) throw error;
  console.log(
    `Mock do gateway em http://localhost:${config.port}${basePath} (cenário: ${config.scenario})`,
  );
});
