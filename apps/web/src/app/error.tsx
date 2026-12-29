"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";

/** Mostrada quando uma página não consegue ser montada, em geral porque a API não respondeu. */
export default function ErrorPage({ reset }: { reset: () => void }) {
  const router = useRouter();

  function retry() {
    // Só o reset repetiria o erro: o refresh busca os dados de novo no servidor.
    startTransition(() => {
      router.refresh();
      reset();
    });
  }

  return (
    <div role="alert">
      <h1 className="text-4xl">Não foi possível carregar esta página</h1>
      <p className="mt-4">A loja pode estar fora do ar. Aguarde um pouco e tente de novo.</p>
      <button type="button" onClick={retry} className="button mt-8">
        Tentar de novo
      </button>
    </div>
  );
}
