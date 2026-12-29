"use client";

import { useState } from "react";

/** Código Pix com botão de copiar e o aviso de que o pagamento é simulado. */
export function PixCode({ code }: { code: string }) {
  const [feedback, setFeedback] = useState("");

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setFeedback("Código copiado.");
    } catch {
      // O navegador pode negar o acesso, ou não oferecê-lo fora de HTTPS.
      setFeedback("Não foi possível copiar. Selecione o código e copie.");
    }
  }

  return (
    <section aria-labelledby="codigo-pix" className="mt-8">
      <h3 id="codigo-pix" className="text-xl">
        Código Pix
      </h3>
      <p className="mt-2">
        <strong>Pagamento simulado.</strong> Este código não funciona em nenhum banco.
      </p>
      <code className="mt-4 block border-2 border-ink bg-white p-4 text-base break-all select-all">
        {code}
      </code>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
        <button type="button" onClick={handleCopy} className="button">
          Copiar código
        </button>
        {/* Sempre presente: um leitor de tela só anuncia mudanças em regiões que já existiam. */}
        <span role="status">{feedback}</span>
      </div>
    </section>
  );
}
