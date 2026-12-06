import { enSoles } from "@/compartido/ui/textos-del-local";
import { type Franja, franjaDe, precioMasBajo } from "../../utilidades/franjas-del-dia";
import type { HoraDelTipo } from "../../utilidades/turnos-por-hora";

/** De día y de noche, cada una con su precio más bajo; solo si el día tiene las dos. */
export function SelectorDeFranja({ horas, vista, alElegir, className = "mx-1 mt-1 mb-2 bg-[#e3e9dd]" }: {
  horas: HoraDelTipo[];
  vista: Franja;
  alElegir: (franja: Franja) => void;
  /** Dónde va y su fondo: sobre la tarjeta clara o sobre la foto. */
  className?: string;
}) {
  const franjas = (["DIA", "NOCHE"] as const).filter((f) => horas.some((h) => franjaDe(h) === f));
  if (franjas.length < 2) return null;
  return (
    <div role="group" aria-label="Franja" className={`flex gap-1 rounded-2xl p-1 ${className}`}>
      {franjas.map((franja) => (
        <button key={franja} type="button" aria-pressed={vista === franja} onClick={() => alElegir(franja)} className="selector-de-tipo text-sm">
          {franja === "DIA" ? "De día" : "De noche"} · desde {enSoles(precioMasBajo(horas.filter((h) => franjaDe(h) === franja)))}
        </button>
      ))}
    </div>
  );
}
