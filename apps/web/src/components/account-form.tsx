"use client";

import { useRouter } from "next/navigation";
import { useEffect, type FormEvent } from "react";
import { login, register, type FieldError } from "@/lib/api";
import { useFormSubmit } from "@/lib/use-form-submit";
import { FormField } from "./form-field";
import { useSession } from "./session-provider";

const minPasswordLength = 8;

interface AccountFormProps {
  mode: "login" | "register";
  /** Para onde ir depois de entrar. */
  returnPath: string;
}

/** Formulário de e-mail e senha, usado no login e no cadastro. */
export function AccountForm({ mode, returnPath }: AccountFormProps) {
  const router = useRouter();
  const { user, setUser } = useSession();
  const { formRef, sending, message, getFieldError, submit } = useFormSubmit();
  const isRegister = mode === "register";

  // Vale para quem acabou de entrar e para quem abriu esta página já logado.
  useEffect(() => {
    if (user) router.replace(returnPath);
  }, [user, returnPath, router]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email"));
    const password = String(data.get("password"));

    void submit(findErrors(email, password, isRegister), async () => {
      setUser(await (isRegister ? register(email, password) : login(email, password)));
    });
  }

  return (
    // Com `post`, um envio antes de o JavaScript carregar não coloca a senha no endereço da página.
    <form
      ref={formRef}
      method="post"
      noValidate
      onSubmit={handleSubmit}
      className="mt-8 max-w-md space-y-6"
    >
      {message && (
        <p role="alert" className="border-l-8 border-magenta bg-white p-4">
          {message}
        </p>
      )}
      <FormField
        name="email"
        label="E-mail"
        type="email"
        autoComplete="email"
        error={getFieldError("email")}
      />
      <FormField
        name="password"
        label="Senha"
        type="password"
        autoComplete={isRegister ? "new-password" : "current-password"}
        {...(isRegister && { hint: `Pelo menos ${minPasswordLength} caracteres.` })}
        error={getFieldError("password")}
      />
      <button type="submit" disabled={sending} className="button w-full">
        {sending ? "Aguarde…" : isRegister ? "Criar conta" : "Entrar"}
      </button>
    </form>
  );
}

/** Evita uma ida à API nos casos mais comuns. As regras completas são as dela. */
function findErrors(email: string, password: string, isRegister: boolean): FieldError[] {
  const errors: FieldError[] = [];
  if (!email.trim()) errors.push({ field: "email", message: "Informe o e-mail" });
  if (!password) {
    errors.push({ field: "password", message: "Informe a senha" });
  } else if (isRegister && password.length < minPasswordLength) {
    errors.push({
      field: "password",
      message: `A senha precisa ter pelo menos ${minPasswordLength} caracteres`,
    });
  }
  return errors;
}
