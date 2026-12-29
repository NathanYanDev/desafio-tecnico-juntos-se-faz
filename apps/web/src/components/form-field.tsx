import type { InputHTMLAttributes } from "react";

interface FormFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Também é o ID do campo, por isso não pode se repetir na página. */
  name: string;
  label: string;
  hint?: string;
  error?: string | undefined;
}

/** Campo de texto com label, dica e erro ligados a ele para leitores de tela. */
export function FormField({ name, label, hint, error, ...inputProps }: FormFieldProps) {
  const hintId = `${name}-dica`;
  const errorId = `${name}-erro`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(" ");

  return (
    <div>
      <label htmlFor={name} className="font-bold">
        {label}
      </label>
      {hint && (
        <p id={hintId} className="text-base">
          {hint}
        </p>
      )}
      <input
        {...inputProps}
        id={name}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className="mt-1 block min-h-12 w-full border-2 border-ink bg-white px-3 aria-invalid:border-magenta"
      />
      {error && (
        <p id={errorId} className="mt-1 font-bold text-magenta">
          {error}
        </p>
      )}
    </div>
  );
}
