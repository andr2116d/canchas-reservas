import { enSoles } from "@/compartido/ui/textos-del-local";
import type { EstadoDeLaParte } from "../../hooks/cobrar-plan";
import type { MedioEnLinea } from "../../servicios/pago.api";
import { aCentimos } from "../../utilidades/parte-del-pago";
import type { ParteDelPlan } from "../../utilidades/plan-de-pago";
import { NOMBRE_DEL_MEDIO } from "./nombre-del-medio";

const TEXTO: Record<EstadoDeLaParte, string> = {
  PAGANDO: "pagando…",
  PAGADA: "pagado",
  RECHAZADA: "no se aprobó",
  ESPERANDO_QR: "escanea el QR",
};

interface ProgresoDelPagoProps {
  cobradas: ParteDelPlan[];
  /** Lo que se intentó cobrar con cada medio en este pago y en qué quedó. */
  estados: Partial<Record<MedioEnLinea, { estado: EstadoDeLaParte; monto: string }>>;
}

/** Cómo va cada parte: lo ya cobrado en esta visita y lo que se está cobrando o falló. */
export function ProgresoDelPago({ cobradas, estados }: ProgresoDelPagoProps) {
  const enCurso = (Object.entries(estados) as [MedioEnLinea, { estado: EstadoDeLaParte; monto: string }][])
    .filter(([, { estado }]) => estado !== "PAGADA")
    .map(([medio, { estado, monto }]) => ({ medio, monto, estado }));
  const filas = [...cobradas.map((parte) => ({ ...parte, estado: "PAGADA" as const })), ...enCurso];
  if (!filas.length) return null;
  return (
    <ul aria-label="Avance del pago" aria-live="polite" className="flex flex-col gap-1 rounded-xl bg-tiza px-4 py-3 text-sm">
      {filas.map(({ medio, monto, estado }) => (
        <li key={`${medio}-${estado}`} className={estado === "RECHAZADA" ? "font-semibold text-error" : estado === "PAGADA" ? "text-botella" : "text-tinta"}>
          {`${estado === "PAGADA" ? "✓" : estado === "RECHAZADA" ? "✗" : "·"} Con ${NOMBRE_DEL_MEDIO[medio]} ${enSoles((aCentimos(monto) / 100).toFixed(2))}: ${TEXTO[estado]}`}
        </li>
      ))}
    </ul>
  );
}
