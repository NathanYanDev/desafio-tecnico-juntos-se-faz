import { pino, type Logger } from "pino";

/** Cria um logger que guarda em memória as linhas que iriam para a saída. */
export function captureLogs(): { logger: Logger; lines: string[] } {
  const lines: string[] = [];
  const logger = pino({ level: "trace" }, { write: (line: string) => void lines.push(line) });
  return { logger, lines };
}
