import Link from "next/link";
import type { ClubPublico } from "@/compartido/club/servicios/club";
import { reglaEnPalabras } from "@/compartido/club/utilidades/regla-en-palabras";

const ENLACE = "font-bold text-botella underline";

/** Lo que se devuelve del adelanto según cuánto antes se cancela, con la política completa a un toque. */
export function ReglaDeCancelacion({ cancelacion }: Pick<ClubPublico, "cancelacion">) {
  if (!cancelacion) return <p>Pronto publicaremos cuánto se devuelve según la anticipación.</p>;
  return (
    <>
      <table className="tabla-de-la-regla">
        <thead><tr><th scope="col">Si cancelas</th><th scope="col">Se devuelve</th></tr></thead>
        <tbody>{reglaEnPalabras(cancelacion).map((fila) => <tr key={fila.cuando}><td>{fila.cuando}</td><td>{fila.devolucion}</td></tr>)}</tbody>
      </table>
      <p>Lo que pagaste por encima del adelanto se devuelve siempre. <Link href="/legal/cancelaciones" className={ENLACE}>Ver la política completa</Link></p>
    </>
  );
}
