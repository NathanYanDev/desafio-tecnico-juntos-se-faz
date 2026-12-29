import type { Metadata } from "next";
import { Atkinson_Hyperlegible, Bricolage_Grotesque } from "next/font/google";
import Link from "next/link";
import type { ReactNode } from "react";
import { AccountNav } from "@/components/account-nav";
import { SessionProvider } from "@/components/session-provider";
import "./globals.css";

const atkinson = Atkinson_Hyperlegible({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-atkinson",
});
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage" });

export const metadata: Metadata = {
  title: { default: "Estante", template: "%s | Estante" },
  description: "Materiais digitais para quem está começando a programar.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={`${atkinson.variable} ${bricolage.variable}`}>
      <body className="flex min-h-dvh flex-col">
        {/* Só aparece com o foco do teclado, para pular o cabeçalho. */}
        <a
          href="#conteudo"
          className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:bg-white focus:px-4 focus:py-2"
        >
          Ir para o conteúdo
        </a>
        <SessionProvider>
          <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-6 px-5 py-6">
            <Link href="/" className="font-display text-2xl font-bold">
              Estante
            </Link>
            <AccountNav />
          </header>
          <main id="conteudo" tabIndex={-1} className="mx-auto w-full max-w-5xl grow px-5 py-8">
            {children}
          </main>
        </SessionProvider>
        <footer className="mx-auto w-full max-w-5xl px-5 py-8 text-base">
          Loja de demonstração. Os produtos são fictícios e nenhum pagamento é real.
        </footer>
      </body>
    </html>
  );
}
