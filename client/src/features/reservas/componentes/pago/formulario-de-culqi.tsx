import { enSoles } from "@/compartido/ui/textos-del-local";
import { BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import type { ParteEnCheckout } from "../../hooks/use-checkout-del-pago";

/** Deja un espacio estable para el formulario oficial y permite detener esa parte del plan. */
export function FormularioDeCulqi({ id, parte, cerrar }: { id: string; parte?: ParteEnCheckout; cerrar: () => void }) {
  return (
    <section aria-label="Pago con Culqi" className="-mx-5 grid min-w-0 scroll-mt-24 gap-2 rounded-xl border border-linea bg-papel p-1 sm:mx-0 sm:p-4">
      <div className="flex min-h-20 flex-wrap items-center justify-between gap-2 px-1 sm:min-h-11">
        <p aria-live="polite" className="text-sm font-semibold text-tinta">
          {parte ? `Parte ${parte.numero} de ${parte.cantidad} · ${parte.medio === "TARJETA" ? "Tarjeta" : "Yape"} · ${enSoles(parte.monto)}` : "Formulario seguro de Culqi"}
        </p>
        {parte && <button type="button" onClick={cerrar} className={BOTON_SECUNDARIO}>Cerrar formulario</button>}
      </div>
      <div className="relative h-[30rem] min-w-0 rounded-xl bg-tiza/40">
        {!parte && <p className="absolute px-3 py-3 text-sm text-grava">Pulsa Pagar para abrir el formulario de la primera parte.</p>}
        <div id={id} className="size-full min-w-0 [&_iframe]:block [&_iframe]:size-full!" />
      </div>
    </section>
  );
}
