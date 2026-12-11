import { BarraDePlazo, diasHabilesQueQuedan, nivelPorDiasRestantes, type NivelDelPlazo } from "@/compartido/ui/barra-de-plazo";
import type { FilaDeHoja } from "../servicios/reclamos";

type Plazo = Pick<FilaDeHoja, "estado" | "diasHabilesRestantes" | "vencida" | "fueraDePlazo" | "respondidaEn">;

const DIAS_DEL_PLAZO = 15;
const FECHA = new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", day: "2-digit", month: "2-digit", year: "numeric" });

function texto({ estado, diasHabilesRestantes: quedan, vencida, fueraDePlazo, respondidaEn }: Plazo): string {
  if (estado === "RESPONDIDA") return `Respondida el ${FECHA.format(new Date(respondidaEn!))}${fueraDePlazo ? " · fuera de plazo" : ""}`;
  if (vencida) return `Vencida hace ${-quedan!} ${quedan === -1 ? "día hábil" : "días hábiles"}`;
  return diasHabilesQueQuedan(quedan ?? 0);
}

function nivel({ estado, diasHabilesRestantes: quedan, vencida, fueraDePlazo }: Plazo): NivelDelPlazo {
  if (estado === "RESPONDIDA") return fueraDePlazo ? "vencido" : "cumplido";
  if (vencida) return "vencido";
  return nivelPorDiasRestantes(quedan ?? 0);
}

/** Cuánto queda del plazo legal: verde, ámbar con 3 días o menos, rojo si venció. */
export function PlazoDeLaHoja({ plazo }: { plazo: Plazo }) {
  const usados = plazo.estado === "RESPONDIDA" ? DIAS_DEL_PLAZO : DIAS_DEL_PLAZO - (plazo.diasHabilesRestantes ?? 0);
  return <BarraDePlazo texto={texto(plazo)} nivel={nivel(plazo)} usados={usados} total={DIAS_DEL_PLAZO} />;
}
