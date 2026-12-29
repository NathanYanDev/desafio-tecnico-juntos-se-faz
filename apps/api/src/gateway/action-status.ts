import type { SimulatedStatus, SimulationAction } from "./payment-gateway.js";

/**
 * Status que cada ação deve produzir, usado para conferir a resposta do gateway.
 *
 * O mock tem o próprio mapa. A repetição é proposital: se os dois lados compartilhassem o mapa, um
 * erro nele passaria despercebido nos testes.
 */
export const expectedStatusByAction: Record<SimulationAction, SimulatedStatus> = {
  approve: "approved",
  decline: "declined",
  cancel: "cancelled",
  expire: "expired",
};
