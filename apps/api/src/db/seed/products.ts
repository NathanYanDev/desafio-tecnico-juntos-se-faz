import type { SeedProduct } from "./seed-products.js";

/** Catálogo de demonstração: materiais digitais fictícios para quem está começando a programar. */
export const products: SeedProduct[] = [
  {
    slug: "checklist-de-deploy",
    name: "Checklist de deploy",
    description: "Uma página em PDF com o que conferir antes e depois de publicar um projeto.",
    priceCents: 990,
  },
  {
    slug: "guia-pratico-de-git",
    name: "Guia prático de Git",
    description:
      "E-book com os comandos do dia a dia, resolução de conflitos e formas de desfazer erros sem perder trabalho. Cada capítulo termina com um exercício.",
    priceCents: 3990,
  },
  {
    slug: "planilha-de-estudos",
    name: "Planilha de estudos para devs",
    description:
      "Organize metas semanais, acompanhe as horas de estudo e veja seu progresso por tecnologia.",
    priceCents: 1990,
  },
  {
    slug: "template-de-portfolio",
    name: "Template de portfólio",
    description:
      "Modelo de site em Next.js e Tailwind para apresentar seus projetos. É responsivo, tem tema claro e escuro e acompanha instruções de personalização e publicação.",
    priceCents: 7990,
  },
  {
    slug: "kit-de-entrevista-tecnica",
    name: "Kit de entrevista técnica",
    description:
      "Perguntas comentadas de JavaScript, HTTP e banco de dados, com um roteiro para apresentar seus projetos.",
    priceCents: 5990,
  },
  {
    slug: "curso-de-apis-com-nodejs",
    name: "Curso de APIs com Node.js",
    description:
      "Curso em vídeo que constrói uma API do zero: rotas, validação, banco de dados, autenticação, testes e deploy. Inclui o código-fonte de cada aula e um projeto final para o portfólio.",
    priceCents: 14990,
  },
];
