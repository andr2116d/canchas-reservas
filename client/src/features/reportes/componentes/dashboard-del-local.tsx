import Link from "next/link";
import { BOTON_SECUNDARIO, TARJETA } from "@/compartido/ui/estilos";
import type { Dashboard } from "../servicios/dashboard.servidor";
import { formatearAporte, INDICADORES, PERIODOS, rutaDelDashboard } from "../utilidades/indicadores";
import { ReservasDelIndicador } from "./reservas-del-indicador";
import { SelectorDeMes } from "./selector-de-mes";

const dia = (fecha: string) => fecha.split("-").reverse().join("/");

export function DashboardDelLocal({ dashboard }: { dashboard: Dashboard }) {
  const { periodo, hoy, desde, hasta, totales, detalle } = dashboard;
  const mes = periodo === "mes" ? desde.slice(0, 7) : undefined;
  const indicadorActivo = INDICADORES.find(({ clave }) => clave === detalle?.indicador);
  return (
    <section id="dashboard" aria-labelledby="titulo-dashboard" className="scroll-mt-6 space-y-4">
      <header className={`${TARJETA} flex flex-wrap items-end justify-between gap-4 text-tinta`}>
        <div className="space-y-2">
          <h2 id="titulo-dashboard" className="font-titular text-4xl leading-tight font-black text-balance">Indicadores del local</h2>
          <p className="text-base font-semibold tabular-nums">
            {desde === hasta ? dia(desde) : `${dia(desde)} al ${dia(hasta)}`} · Lima
          </p>
          <p className="text-base leading-relaxed text-grava">Importes en soles con IGV incluido.</p>
        </div>
        <div className="space-y-3">
          <nav aria-label="Período del dashboard" className="flex flex-wrap gap-2">
            {PERIODOS.map(({ valor, texto }) => (
              <Link key={valor} href={rutaDelDashboard(valor, undefined, mes)} aria-current={valor === periodo ? "page" : undefined}
                className={`${BOTON_SECUNDARIO} aria-[current=page]:bg-botella aria-[current=page]:text-papel aria-[current=page]:hover:bg-botella-oscura`}>
                {texto}
              </Link>
            ))}
          </nav>
          {mes && <SelectorDeMes key={mes} mes={mes} hoy={hoy} indicador={detalle?.indicador} />}
        </div>
      </header>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {INDICADORES.map((indicador) => (
          <article key={indicador.clave} aria-label={indicador.titulo} className={`${TARJETA} relative flex flex-col gap-3 transition-colors hover:border-botella/40 hover:bg-tiza focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-botella`}>
            <h3 className="text-lg leading-snug font-bold text-tinta">
              <Link href={rutaDelDashboard(periodo, indicador.clave, mes)} aria-label={`Ver reservas de ${indicador.titulo.toLowerCase()}`}
                className="after:absolute after:inset-0 focus-visible:outline-none">{indicador.titulo}</Link>
            </h3>
            <p className="font-titular text-3xl leading-tight font-black text-tinta tabular-nums">{formatearAporte(totales[indicador.clave], indicador.unidad)}</p>
            <p className="text-base leading-relaxed text-grava">{indicador.descripcion}</p>
            <span aria-hidden="true" className="mt-auto self-end text-xl font-bold text-botella">↗</span>
          </article>
        ))}
      </div>
      {detalle && indicadorActivo && <ReservasDelIndicador indicador={indicadorActivo} reservas={detalle.reservas} periodo={periodo} mes={mes} />}
    </section>
  );
}
