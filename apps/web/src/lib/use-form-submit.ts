import { useEffect, useRef, useState } from "react";
import { ApiError, type FieldError } from "./api";

/**
 * Controla o envio de um formulário: botão desabilitado, erros por campo e mensagem geral.
 *
 * O foco vai para o primeiro campo com erro, para quem usa teclado ou leitor de tela encontrá-lo.
 */
export function useFormSubmit() {
  const formRef = useRef<HTMLFormElement>(null);
  const [sending, setSending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldError[]>([]);
  const [message, setMessage] = useState<string>();

  useEffect(() => {
    formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [fieldErrors]);

  /** Mostra os erros já conhecidos ou, se não houver nenhum, chama a API. */
  async function submit(knownErrors: FieldError[], send: () => Promise<void>) {
    setMessage(undefined);
    setFieldErrors(knownErrors);
    if (knownErrors.length > 0) return;

    setSending(true);
    try {
      await send();
      // Depois do sucesso o botão continua desabilitado, porque a tela vai mudar.
    } catch (error) {
      setSending(false);
      if (!(error instanceof ApiError)) throw error;
      setFieldErrors(error.fields);
      setMessage(error.message);
    }
  }

  const getFieldError = (field: string) =>
    fieldErrors.find((error) => error.field === field)?.message;

  return { formRef, sending, message, getFieldError, submit };
}
