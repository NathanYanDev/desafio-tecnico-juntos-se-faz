import type { SimulationAction } from "@/lib/api-types";

const actions: { action: SimulationAction; label: string }[] = [
  { action: "approve", label: "Aprovar" },
  { action: "decline", label: "Recusar" },
  { action: "expire", label: "Expirar" },
  { action: "cancel", label: "Cancelar" },
];

interface SandboxPanelProps {
  onSimulate: (action: SimulationAction) => void;
  disabled: boolean;
}

/** Controles de demonstração que fazem o papel do banco. Não fazem parte da loja. */
export function SandboxPanel({ onSimulate, disabled }: SandboxPanelProps) {
  return (
    <section aria-labelledby="simulador" className="mt-12 border-2 border-dashed border-ink p-6">
      <h3 id="simulador" className="text-xl">
        Simulador sandbox
      </h3>
      <p className="mt-2 text-base">
        Só existe nesta demonstração. Escolha o que o banco responderia para este pagamento.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        {actions.map(({ action, label }) => (
          <button
            key={action}
            type="button"
            disabled={disabled}
            onClick={() => onSimulate(action)}
            className="min-h-12 cursor-pointer border-2 border-ink bg-white px-5 font-bold hover:bg-ink hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}
