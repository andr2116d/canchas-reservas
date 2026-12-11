import Link from "next/link";
import { BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import type { Dashboard } from "../servicios/dashboard.servidor";
import { fechaDelDashboard, formatearAporte, INDICADORES, PERIODOS, porcentajeCobrado, rutaDelDashboard, type Indicador } from "../utilidades/indicadores";
import { ReservasDelIndicador } from "./reservas-del-indicador";
import { SelectorDeMes } from "./selector-de-mes";

const ICONOS: Record<Indicador, string> = {
  "ingreso-cobrado": "M3 6h18v12H3z M8 12l2 2 5-5",
  "saldo-por-cobrar": "M5 3h14v18l-3-2-4 2-4-2-3 2z M8 8h8 M8 12h5",
  "turnos-programados": "M4 6h16v14H4z M8 3v6 M16 3v6 M4 11h16 M8 15h3",
  "ingreso-proyectado": "M4 19h16 M5 15l5-5 4 3 5-7 M15 6h4v4",
  "cargos-material": "M4 7l8-4 8 4v10l-8 4-8-4z M4 7l8 4 8-4 M12 11v10 M8 5l8 4",
  "horas-vendidas": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2",
  "turnos-expirados": "M7 3h10 M7 21h10 M8 3v4l4 5 4-5V3 M8 21v-4l4-5 4 5v4",
  "cancelados-cliente": "M10 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M3 20v-2a4 4 0 0 1 4-4h4 M15 14l5 5 M20 14l-5 5",
  "cancelados-local": "M12 3l10 17H2z M12 9v4 M12 16h.01",
  "redondeo-a-favor": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v10 M9 9h4.5a2 2 0 0 1 0 4H10a2 2 0 0 0 0 4h5",
};

const COLORES: Partial<Record<Indicador, string>> = {
  "ingreso-cobrado": "bg-[#0F3B28] text-white",
  "saldo-por-cobrar": "bg-[#FFF3D6] text-[#6B4400]",
  "turnos-expirados": "bg-[#FFF3D6] text-[#6B4400]",
  "cancelados-cliente": "bg-[#F2F4F3] text-[#394843]",
  "cancelados-local": "bg-[#FDECEA] text-[#8F1D17]",
};

const PRINCIPALES = ["ingreso-cobrado", "saldo-por-cobrar", "turnos-programados"] as const;
const GRUPOS = [
  { titulo: "Dinero", claves: ["ingreso-proyectado", "cargos-material", "redondeo-a-favor"], columnas: "xl:grid-cols-1" },
  { titulo: "Operación", claves: ["horas-vendidas", "turnos-expirados", "cancelados-cliente", "cancelados-local"], columnas: "" },
] as const;

export function EncabezadoDelDashboard({ dashboard }: { dashboard?: Dashboard }) {
  const periodo = dashboard?.periodo;
  const mes = dashboard && periodo === "mes" ? dashboard.desde.slice(0, 7) : undefined;
  return (
    <header className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 id="titulo-dashboard" className="font-titular text-[2rem] leading-tight font-black text-[#0F3B28]">Administración</h1>
          {dashboard && <p className="text-sm font-semibold text-[#4A5F55]">{fechaDelDashboard(dashboard.desde, dashboard.hasta)}</p>}
        </div>
        <nav aria-label="Período del dashboard" className="flex flex-wrap gap-1">
          {PERIODOS.map(({ valor, texto }) => (
            <Link key={valor} href={rutaDelDashboard(valor, undefined, mes)} aria-current={valor === periodo ? "page" : undefined}
              className={`${BOTON_SECUNDARIO} aria-[current=page]:bg-botella aria-[current=page]:text-white aria-[current=page]:hover:bg-botella-oscura`}>
              {texto}
            </Link>
          ))}
        </nav>
      </div>
      {dashboard && mes && <SelectorDeMes key={mes} mes={mes} hoy={dashboard.hoy} indicador={dashboard.detalle?.indicador} />}
    </header>
  );
}

function TarjetaDeIndicador({ clave, dashboard, grande }: { clave: Indicador; dashboard: Dashboard; grande: boolean }) {
  const indicador = INDICADORES.find((item) => item.clave === clave)!;
  const { periodo, desde, totales } = dashboard;
  const mes = periodo === "mes" ? desde.slice(0, 7) : undefined;
  const destacada = clave === "ingreso-cobrado";
  const proyectado = totales["ingreso-proyectado"];
  const porcentaje = porcentajeCobrado(totales["ingreso-cobrado"], proyectado);

  return (
    <article aria-label={indicador.titulo} className="min-w-0">
      <Link href={rutaDelDashboard(periodo, clave, mes)} title={indicador.descripcion}
        aria-label={`Ver reservas de ${indicador.titulo.toLowerCase()}`}
        aria-describedby={`valor-${clave} explicacion-${clave}`}
        className={`group flex h-full min-h-28 flex-col gap-3 rounded-2xl border border-[#D5E0D8] p-4 shadow-sm transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F3B28] ${grande ? "sm:p-5 lg:min-h-40" : ""} ${COLORES[clave] ?? "bg-white text-[#0F3B28]"}`}>
        <div className="flex items-start gap-2">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d={ICONOS[clave]} />
          </svg>
          <h3 className="min-w-0 text-sm leading-snug font-bold group-hover:underline">{indicador.titulo}</h3>
          <span aria-hidden="true" className="ml-auto text-sm">↗</span>
        </div>
        <p id={`valor-${clave}`} className={`font-titular leading-none font-black tabular-nums [overflow-wrap:anywhere] ${grande ? "text-[clamp(44px,4vw,56px)]" : "mt-auto text-[2rem]"} ${destacada ? "text-[#C8F169]" : ""}`}>
          {formatearAporte(totales[clave], indicador.unidad)}
        </p>
        <span id={`explicacion-${clave}`} className="sr-only">{indicador.descripcion}</span>
        {destacada && (
          <div className="mt-auto space-y-2">
            <progress aria-label="Progreso de ingresos cobrados" max={100} value={Math.min(100, Math.max(0, porcentaje))}
              className="block h-2 w-full appearance-none overflow-hidden rounded-full bg-white/25 [&::-moz-progress-bar]:bg-[#C8F169] [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:bg-[#C8F169]" />
            <p className="text-sm font-semibold">{porcentaje}% de {formatearAporte(proyectado, "centimos")} proyectado</p>
          </div>
        )}
      </Link>
    </article>
  );
}

export function DashboardDelLocal({ dashboard }: { dashboard: Dashboard }) {
  const { periodo, desde, detalle } = dashboard;
  const mes = periodo === "mes" ? desde.slice(0, 7) : undefined;
  const indicadorActivo = INDICADORES.find(({ clave }) => clave === detalle?.indicador);
  // El redondeo en efectivo es raro: su tarjeta aparece solo si lo hubo en el período.
  const visibles = (claves: readonly Indicador[]) => claves.filter((clave) => clave !== "redondeo-a-favor" || dashboard.totales[clave] > 0);
  const tarjetas = (claves: readonly Indicador[], grande = false) =>
    visibles(claves).map((clave) => <TarjetaDeIndicador key={clave} clave={clave} dashboard={dashboard} grande={grande} />);

  return (
    <section id="dashboard" aria-labelledby="titulo-dashboard" className="scroll-mt-6 space-y-4">
      <EncabezadoDelDashboard dashboard={dashboard} />
      <section aria-label="Indicadores del local" className="space-y-4">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
          {tarjetas(PRINCIPALES, true)}
        </div>
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          {GRUPOS.map(({ titulo, claves, columnas }) => (
            <section key={titulo} aria-label={titulo} className="grid min-w-0 grid-rows-[auto_1fr] gap-2">
              <h2 className="text-xs font-bold tracking-widest text-[#4A5F55] uppercase">{titulo}</h2>
              <div className={`grid grid-cols-2 gap-3 xl:auto-rows-fr ${columnas}`}>{tarjetas(claves)}</div>
            </section>
          ))}
        </div>
        <p className="text-sm text-[#4A5F55]">Importes en soles con IGV incluido.</p>
      </section>
      {detalle && indicadorActivo && <ReservasDelIndicador indicador={indicadorActivo} reservas={detalle.reservas} periodo={periodo} mes={mes} />}
    </section>
  );
}
