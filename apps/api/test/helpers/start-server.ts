import { createServer, type RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import { onTestFinished } from "vitest";

/** Sobe um servidor em uma porta livre, encerrado ao fim do teste, e devolve a URL dele. */
export async function startServer(listener: RequestListener): Promise<string> {
  const server = createServer(listener);
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  onTestFinished(async () => {
    const closed = new Promise((resolve) => server.close(resolve));
    // Sem isto, uma conexão que o cenário de timeout deixou aberta impediria o encerramento.
    server.closeAllConnections();
    await closed;
  });

  const { port } = server.address() as AddressInfo;
  return `http://127.0.0.1:${port}`;
}
