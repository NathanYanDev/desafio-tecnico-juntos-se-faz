import type { ReactNode } from "react";

interface Cover {
  /** Altura do desenho. A largura é sempre 240. */
  height: number;
  background: string;
  drawing: ReactNode;
}

/** Repete um desenho em cada posição vertical informada. */
function rows(positions: number[], draw: (y: number, index: number) => ReactNode) {
  return positions.map((y, index) => <g key={y}>{draw(y, index)}</g>);
}

// Cada capa mostra o que o material contém. A chave é o slug, que não muda quando o nome é editado.
const covers: Record<string, Cover> = {
  "checklist-de-deploy": {
    height: 290,
    background: "fill-marker",
    drawing: rows([44, 98, 152, 206], (y, index) => (
      <>
        <rect x="40" y={y} width="34" height="34" rx="5" className="fill-white stroke-ink" strokeWidth="5" />
        {index < 3 && (
          <path d={`M48 ${y + 17}l8 9 20-24`} className="fill-none stroke-ink" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        )}
        <rect x="92" y={y + 12} width={[104, 76, 96, 60][index]} height="10" rx="5" className="fill-ink" />
      </>
    )),
  },
  "curso-de-apis-com-nodejs": {
    height: 330,
    background: "fill-magenta",
    drawing: (
      <>
        {rows([40, 82, 124], (y, index) => (
          <>
            <rect x="36" y={y} width={[52, 64, 52][index]} height="28" rx="14" className={index === 1 ? "fill-marker" : "fill-white"} />
            <text x={[62, 68, 62][index]} y={y + 19.5} textAnchor="middle" fontSize="15" fontWeight="700" className="fill-ink font-display">
              {["GET", "POST", "GET"][index]}
            </text>
            <rect x={index === 1 ? 110 : 98} y={y + 9} width={[92, 70, 60][index]} height="10" rx="5" className="fill-white" />
          </>
        ))}
        <circle cx="120" cy="238" r="50" className="fill-white" />
        <path d="M105 212l42 26-42 26z" className="fill-magenta stroke-magenta" strokeWidth="6" strokeLinejoin="round" />
      </>
    ),
  },
  "guia-pratico-de-git": {
    height: 310,
    background: "fill-pen-dark",
    drawing: (
      <>
        <g className="fill-none" strokeWidth="9" strokeLinecap="round">
          <path d="M84 48V262" className="stroke-white" />
          <path d="M84 92C84 130 160 112 160 150V176C160 206 84 186 84 216" className="stroke-marker" />
        </g>
        {[48, 92, 154, 216, 262].map((y) => (
          <circle key={y} cx="84" cy={y} r="12" className="fill-pen-dark stroke-white" strokeWidth="8" />
        ))}
        {[146, 180].map((y) => (
          <circle key={y} cx="160" cy={y} r="12" className="fill-pen-dark stroke-marker" strokeWidth="8" />
        ))}
      </>
    ),
  },
  "kit-de-entrevista-tecnica": {
    height: 300,
    background: "fill-board",
    drawing: (
      <>
        <path d="M36 44h124a12 12 0 0 1 12 12v66a12 12 0 0 1-12 12H74l-24 24v-24H36a12 12 0 0 1-12-12V56a12 12 0 0 1 12-12z" className="fill-white" />
        <text x="98" y="113" textAnchor="middle" fontSize="70" fontWeight="800" className="fill-board font-display">
          ?
        </text>
        <path d="M82 170h124a12 12 0 0 1 12 12v54a12 12 0 0 1-12 12h-14v24l-24-24H82a12 12 0 0 1-12-12v-54a12 12 0 0 1 12-12z" className="fill-marker" />
        <rect x="90" y="190" width="106" height="10" rx="5" className="fill-ink" />
        <rect x="90" y="214" width="70" height="10" rx="5" className="fill-ink" />
      </>
    ),
  },
  "planilha-de-estudos": {
    height: 250,
    background: "fill-marker",
    drawing: (
      <>
        <rect x="32" y="40" width="180" height="170" className="fill-white" />
        <rect x="32" y="40" width="180" height="34" className="fill-ink" />
        {/* Horas de estudo por dia: cada coluna é um dia da semana. */}
        {[2, 3, 1, 4, 3].map((hours, day) =>
          Array.from({ length: hours }, (_, hour) => (
            <rect key={`${day}-${hour}`} x={32 + day * 36} y={176 - hour * 34} width="36" height="34" className="fill-board" />
          )),
        )}
        <path d="M32 40h180v170H32zM68 40v170M104 40v170M140 40v170M176 40v170M32 74h180M32 108h180M32 142h180M32 176h180" className="fill-none stroke-ink" strokeWidth="4" />
      </>
    ),
  },
  "template-de-portfolio": {
    height: 280,
    background: "fill-magenta",
    drawing: (
      <>
        {/* A janela é metade clara, metade escura: os dois temas do modelo. */}
        <rect x="30" y="50" width="184" height="180" rx="10" className="fill-white" />
        <path d="M122 50h82a10 10 0 0 1 10 10v160a10 10 0 0 1-10 10h-82z" className="fill-ink" />
        {[48, 64, 80].map((x) => (
          <circle key={x} cx={x} cy="68" r="5" className="fill-magenta" />
        ))}
        <circle cx="122" cy="118" r="25" className="fill-marker" />
        <path d="M66 164h56v10H66zM82 186h40v10H82z" className="fill-ink" />
        <path d="M122 164h56v10h-56zM122 186h40v10h-40z" className="fill-white" />
      </>
    ),
  },
};

// Um produto novo no banco ainda não tem capa própria.
const defaultCover: Cover = {
  height: 300,
  background: "fill-ink",
  drawing: (
    <>
      <rect x="40" y="48" width="150" height="16" rx="8" className="fill-marker" />
      <rect x="40" y="82" width="104" height="16" rx="8" className="fill-white" />
    </>
  ),
};

/** Capa de um produto. É decorativa: o nome precisa aparecer em texto ao lado dela. */
export function ProductCover({ slug, className = "" }: { slug: string; className?: string }) {
  const { height, background, drawing } = covers[slug] ?? defaultCover;
  return (
    <svg viewBox={`0 0 240 ${height}`} aria-hidden="true" className={`block h-auto ${className}`}>
      <rect width="240" height={height} className={background} />
      {drawing}
      {/* Lombada */}
      <rect width="12" height={height} className="fill-black/20" />
    </svg>
  );
}
