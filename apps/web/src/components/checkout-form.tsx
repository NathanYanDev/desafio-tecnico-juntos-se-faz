"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { ApiError, createOrder, type FieldError } from "@/lib/api";
import { useFormSubmit } from "@/lib/use-form-submit";
import { useRequiredUser } from "@/lib/use-required-user";
import { FormField } from "./form-field";
import { SessionError } from "./session-error";
import { useSession } from "./session-provider";

/** Dados de quem compra. Cria o pedido e segue para o pagamento, que é feito na tela do pedido. */
export function CheckoutForm({ productId }: { productId: string }) {
  const router = useRouter();
  const user = useRequiredUser();
  const { setUser, error: sessionError } = useSession();
  const { formRef, sending, message, getFieldError, submit } = useFormSubmit();

  if (sessionError) return <SessionError error={sessionError} />;
  if (!user) return <p role="status">Carregando…</p>;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const customerName = String(data.get("customerName"));
    const customerEmail = String(data.get("customerEmail"));

    void submit(findErrors(customerName, customerEmail), async () => {
      try {
        const order = await createOrder({ productId, customerName, customerEmail });
        // Sem deixar o formulário no histórico: voltar a ele levaria a criar outro pedido.
        router.replace(`/pedidos/${order.id}`);
      } catch (error) {
        // A sessão expirou com a tela aberta: esquecer a pessoa leva ao login.
        if (error instanceof ApiError && error.code === "unauthenticated") setUser(null);
        throw error;
      }
    });
  }

  return (
    <form ref={formRef} method="post" noValidate onSubmit={handleSubmit} className="space-y-6">
      {message && (
        <p role="alert" className="border-l-8 border-magenta bg-white p-4">
          {message}
        </p>
      )}
      <FormField
        name="customerName"
        label="Nome"
        autoComplete="name"
        maxLength={120}
        error={getFieldError("customerName")}
      />
      <FormField
        name="customerEmail"
        label="E-mail"
        type="email"
        autoComplete="email"
        defaultValue={user.email}
        error={getFieldError("customerEmail")}
      />
      <button type="submit" disabled={sending} className="button w-full">
        {sending ? "Aguarde…" : "Ir para o pagamento"}
      </button>
    </form>
  );
}

/** Evita uma ida à API nos casos mais comuns. As regras completas são as dela. */
function findErrors(customerName: string, customerEmail: string): FieldError[] {
  const errors: FieldError[] = [];
  if (!customerName.trim()) errors.push({ field: "customerName", message: "Informe o nome" });
  if (!customerEmail.trim()) errors.push({ field: "customerEmail", message: "Informe o e-mail" });
  return errors;
}
