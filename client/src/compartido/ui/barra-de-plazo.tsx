/** Cómo va un plazo legal: a tiempo, por vencer (3 días hábiles o menos), vencido o ya cumplido. */
export type NivelDelPlazo = "a-tiempo" | "por-vencer" | "vencido" | "cumplido";

/** El nivel de un plazo abierto según los días hábiles que quedan. */
export const nivelPorDiasRestantes = (quedan: number): NivelDelPlazo =>
  quedan < 0 ? "vencido" : quedan <= 3 ? "por-vencer" : "a-tiempo";

/** «Vence hoy» o «Quedan N días hábiles», para un plazo que no venció. */
export const diasHabilesQueQuedan = (quedan: number) =>
  quedan === 0 ? "Vence hoy" : `Quedan ${quedan} ${quedan === 1 ? "día hábil" : "días hábiles"}`;

const ESTILO: Record<NivelDelPlazo, { texto: string; barra: string }> = {
  "a-tiempo": { texto: "text-[#1f7a4d]", barra: "bg-[#1f7a4d]" },
  "por-vencer": { texto: "text-[#7a4d00]", barra: "bg-alerta" },
  vencido: { texto: "text-error", barra: "bg-error" },
  cumplido: { texto: "text-grava", barra: "bg-linea" },
};

interface BarraDePlazoProps {
  texto: string;
  nivel: NivelDelPlazo;
  /** Días hábiles ya usados del plazo, para llenar la barra. */
  usados: number;
  total: number;
}

/** Cuánto queda de un plazo: el texto en verde, ámbar o rojo y una barra que se llena. */
export function BarraDePlazo({ texto, nivel, usados, total }: BarraDePlazoProps) {
  const ancho = Math.min(100, Math.max(6, (usados / total) * 100));
  return (
    <div className="flex flex-col gap-1.5">
      <span className={`text-sm font-bold ${ESTILO[nivel].texto}`}>{texto}</span>
      <span aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-linea/70">
        <span className={`block h-full rounded-full ${ESTILO[nivel].barra}`} style={{ width: `${ancho}%` }} />
      </span>
    </div>
  );
}
