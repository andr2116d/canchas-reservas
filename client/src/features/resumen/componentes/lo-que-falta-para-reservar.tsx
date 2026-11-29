import Link from "next/link";
import { TARJETA } from "@/compartido/ui/estilos";
import type { Faltante } from "../utilidades/lo-que-falta-para-reservar";

/** Qué impide reservar y dónde se arregla; si no falta nada, lo confirma en una línea. */
export function LoQueFaltaParaReservar({ faltantes }: { faltantes: Faltante[] }) {
  if (faltantes.length === 0) {
    return <p className="w-fit rounded-xl bg-[#e2efe3] px-4 py-2.5 text-sm font-semibold text-botella">El local está listo: ya se puede reservar.</p>;
  }
  return (
    <section aria-labelledby="para-reservar-titulo" className={`${TARJETA} flex flex-col gap-2 border-l-4 border-l-[#c98a1b] md:max-w-xl`}>
      <h2 id="para-reservar-titulo" className="font-titular text-2xl leading-none font-black text-tinta">Para que se pueda reservar</h2>
      <p className="text-sm text-grava">Mientras falte algo de esto, nadie puede separar un turno.</p>
      <ul className="flex flex-col divide-y divide-linea">
        {faltantes.map((faltante) => (
          <li key={faltante.texto} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5">
            <span className="font-semibold text-tinta">{faltante.texto}</span>
            <Link href={faltante.ruta} className="text-sm font-bold text-botella underline decoration-botella/30 underline-offset-4 hover:decoration-botella">
              {faltante.donde}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
