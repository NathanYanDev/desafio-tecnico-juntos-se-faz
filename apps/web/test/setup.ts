import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Sem isto, a tela de um teste continuaria montada no próximo.
afterEach(cleanup);
