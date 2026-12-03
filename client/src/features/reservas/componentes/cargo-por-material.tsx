import Link from "next/link";
import { TARJETA } from "@/compartido/ui/estilos";
import { enSoles } from "@/compartido/ui/textos-del-local";
import type { CargoPorMaterial as Cargo } from "../servicios/reservas";

function EstadoDelCargo({ estado }: { estado: Cargo["estado"] }) {
  if (estado === "PAGADO") return <p className="mt-3 text-sm font-bold text-botella">Pagado.</p>;
  if (estado === "POR_PAGAR") return <p className="mt-3 text-sm text-grava">Se paga en el local.</p>;
  return (
    <p className="mt-3 text-sm text-grava">
      No lo aceptaste en el local.{" "}
      <Link href="/libro-de-reclamaciones" className="font-bold text-botella underline underline-offset-4">
        Deja tu reclamo en el Libro de Reclamaciones
      </Link>
      .
    </p>
  );
}

/** El material que volvió perdido o roto: unidades, precio de cada una, el total y si ya se pagó. */
export function CargoPorMaterial({ cargo }: { cargo: Cargo }) {
  return (
    <section aria-labelledby="titulo-material" className={TARJETA}>
      <h2 id="titulo-material" className="font-titular text-3xl font-black text-cancha">Material perdido o roto</h2>
      <dl className="mt-3 grid gap-2 text-sm">
        {cargo.materiales.map((material) => (
          <div key={material.nombre} className="flex justify-between gap-4">
            <dt className="text-grava">{`${material.unidades} × ${material.nombre} (${enSoles(material.precioPorUnidad)} c/u)`}</dt>
            <dd className="font-bold tabular-nums">{enSoles(material.subtotal)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 border-t border-linea pt-2">
          <dt className="font-bold text-tinta">Total</dt>
          <dd className="font-bold tabular-nums">{enSoles(cargo.total)}</dd>
        </div>
      </dl>
      <EstadoDelCargo estado={cargo.estado} />
    </section>
  );
}
