import Link from "next/link";
import type { ClubPublico } from "@/compartido/club/servicios/club";
import { reglaEnPalabras } from "@/compartido/club/utilidades/regla-en-palabras";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { devolucionDelAdelanto } from "@/compartido/dinero/redondeo";
import { adelantoDeEjemplo } from "../utilidades/lo-que-se-devuelve";

/**
 * Si cancelas: la regla vigente con lo que vuelve en soles del adelanto de un turno real, cómo se
 * devuelve y en cuánto tiempo. Sin regla guardada, no inventa porcentajes.
 */
export function CancelacionEnSoles({ cancelacion, tarifas }: Pick<ClubPublico, "cancelacion" | "tarifas">) {
  const ejemplo = adelantoDeEjemplo(tarifas);
  return (
    <section aria-labelledby="si-cancelas-titulo" className="tarjeta-del-sitio flex flex-col gap-4 text-grava">
      <h2 id="si-cancelas-titulo" className="font-titular text-3xl leading-none font-black text-tinta">Si cancelas</h2>
      <p>Cancelas desde tu reserva hasta que empiece el turno. Del adelanto se devuelve según cuánto antes lo hagas:</p>
      {cancelacion ? (
        <table className="tabla-de-la-regla">
          <thead>
            <tr>
              <th scope="col">Si cancelas</th>
              <th scope="col">Se devuelve</th>
              {ejemplo && <th scope="col">Con {enSoles(ejemplo.monto)} de adelanto ({ejemplo.turno})</th>}
            </tr>
          </thead>
          <tbody>
            {reglaEnPalabras(cancelacion).map((fila) => (
              <tr key={fila.cuando}>
                <td>{fila.cuando}</td>
                <td>{fila.devolucion}</td>
                {ejemplo && <td className="font-bold text-tinta tabular-nums">{enSoles(devolucionDelAdelanto(ejemplo.monto, fila.porcentaje))}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>Pronto publicaremos cuánto se devuelve según la anticipación.</p>
      )}
      <ul className="flex flex-col gap-2">
        <li>Con varios turnos seguidos, cada hora se mide según cuánto falta para su propio inicio.</li>
        <li>Lo que pagaste por encima del adelanto se devuelve siempre.</li>
        <li>Con cuenta eliges cómo: a los medios con que pagaste, en recepción o como crédito, si la regla lo ofrece. Lo pagado con tarjeta o con crédito no se entrega en recepción. Si reservaste sin cuenta, vuelve solo al medio en línea con que pagaste.</li>
        <li>Se devuelve en un máximo de 15 días hábiles; cuánto tarda en verse depende de tu banco.</li>
      </ul>
      <Link href="/legal/cancelaciones" className="font-bold text-botella underline">Ver la política completa</Link>
    </section>
  );
}
