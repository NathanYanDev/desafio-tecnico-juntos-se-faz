"use client";

import type { ApiError } from "@/lib/api";
import { useSession } from "./session-provider";

/** Aviso das telas que exigem login quando não foi possível saber se há alguém logado. */
export function SessionError({ error }: { error: ApiError }) {
  const { retry } = useSession();
  return (
    <div role="alert" className="mt-8">
      <p>{error.message}</p>
      <button type="button" onClick={retry} className="button mt-6">
        Tentar de novo
      </button>
    </div>
  );
}
