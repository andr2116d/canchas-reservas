import type { CSSProperties } from "react";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { aCentimos } from "../../utilidades/parte-del-pago";
import type { ParteDelPlan } from "../../utilidades/plan-de-pago";
import { NOMBRE_DEL_MEDIO } from "./nombre-del-medio";

/**
 * Cuánto pone cada medio de lo que falta, como tramos de una barra en el orden en que se cobran.
 * Es un dibujo: los montos se leen y se escriben en sus campos.
 */
export function BarraDeLaVaca({ partes, falta }: { partes: ParteDelPlan[]; falta: string }) {
  const total = aCentimos(falta);
  if (total <= 0 || partes.length === 0) return null;
  return (
    <div aria-hidden="true" className="barra-de-la-vaca">
      {partes.map(({ medio, monto }) => {
        const parte = Math.max(0, Math.min(total, aCentimos(monto) || 0));
        const nombre = NOMBRE_DEL_MEDIO[medio];
        return (
          <span key={medio} data-medio={medio} style={{ "--parte": parte / total } as CSSProperties}>
            {parte > 0 && `${nombre[0].toUpperCase()}${nombre.slice(1)} ${enSoles((parte / 100).toFixed(2))}`}
          </span>
        );
      })}
    </div>
  );
}
