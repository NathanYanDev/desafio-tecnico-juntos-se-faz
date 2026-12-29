import Link from "next/link";
import type { PaymentStatus as Status } from "@/lib/api-types";

interface StatusContent {
  title: string;
  text: string;
  /** Cores do painel. O título sempre diz o status, então a cor não é a única pista. */
  colors: string;
  /** `retry` gera outro Pix no mesmo pedido; `catalog` volta aos materiais. */
  action?: "retry" | "catalog";
}

const contents: Record<Status, StatusContent> = {
  pending: {
    title: "Aguardando pagamento",
    text: "Esta tela é atualizada sozinha quando o pagamento for confirmado.",
    colors: "bg-marker text-ink",
  },
  approved: {
    title: "Pagamento aprovado",
    text: "Seu pedido está pago. Obrigado pela compra!",
    colors: "bg-board text-white",
    action: "catalog",
  },
  declined: {
    title: "Pagamento recusado",
    text: "Nada foi cobrado. Gere um novo Pix para tentar de novo.",
    colors: "bg-magenta text-white",
    action: "retry",
  },
  failed: {
    title: "O pagamento falhou",
    text: "Seu pedido continua aberto. Gere um novo Pix para tentar de novo.",
    colors: "bg-magenta text-white",
    action: "retry",
  },
  expired: {
    title: "O Pix expirou",
    text: "O prazo para pagar terminou. Gere um novo Pix para continuar.",
    colors: "bg-magenta text-white",
    action: "retry",
  },
  // O cancelamento também encerra o pedido, por isso não há nova tentativa.
  cancelled: {
    title: "Pagamento cancelado",
    text: "Este pedido foi encerrado. Se ainda quiser o material, faça um novo pedido.",
    colors: "bg-ink text-white",
    action: "catalog",
  },
};

interface PaymentStatusProps {
  status: Status;
  /** Gera um novo Pix. Só é usado nos status que permitem nova tentativa. */
  onRetry: () => void;
  /** Desabilita o botão enquanto o novo Pix é gerado. */
  retrying?: boolean;
}

/** Mostra a situação de um pagamento e o que a pessoa pode fazer em seguida. */
export function PaymentStatus({ status, onRetry, retrying = false }: PaymentStatusProps) {
  const { title, text, colors, action } = contents[status];

  return (
    <div>
      {/* O role="status" anuncia a mudança sem interromper a leitura. A ação fica fora, para não ser
          lida junto como se fosse texto. */}
      <div role="status" className={`p-6 ${colors}`}>
        <h2 className="text-2xl">{title}</h2>
        <p className="mt-2">{text}</p>
      </div>
      {action === "retry" && (
        <button type="button" onClick={onRetry} disabled={retrying} className="button mt-6">
          {retrying ? "Aguarde…" : "Gerar novo Pix"}
        </button>
      )}
      {action === "catalog" && (
        <Link href="/" className="button mt-6">
          Ver todos os materiais
        </Link>
      )}
    </div>
  );
}
