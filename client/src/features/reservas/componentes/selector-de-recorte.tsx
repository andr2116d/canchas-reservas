import { horaEnLima } from "@/compartido/ui/fecha-en-lima";
import { enSoles } from "@/compartido/ui/textos-del-local";
import type { PrevisionDeRecorte, TurnoQuitadoPrevisto } from "../servicios/recorte.api";

function anticipacion(minutos: number): string {
  const [horas, resto] = [Math.floor(minutos / 60), minutos % 60];
  return [horas > 0 && `${horas} h`, resto > 0 && `${resto} min`].filter(Boolean).join(" ") || "0 min";
}

function resumenDelTurnoQuitado(turno: TurnoQuitadoPrevisto): string {
  const falta = `faltan ${anticipacion(turno.minutosDeAnticipacion)}`;
  if (turno.devolucion === "0.00") return `${falta} · se retiene ${enSoles(turno.retenido)}`;
  const dev = `devuelve ${turno.porcentaje} % (${enSoles(turno.devolucion)})`;
  return turno.retenido === "0.00" ? `${falta} · ${dev}` : `${falta} · ${dev} · retiene ${enSoles(turno.retenido)}`;
}

function BotonesDeCantidad({
  maximo,
  cantidad,
  cargando,
  alElegir,
}: {
  maximo: number;
  cantidad: number;
  cargando: boolean;
  alElegir: (n: number) => void;
}) {
  const opciones = Array.from({ length: maximo }, (_, i) => i + 1);
  return (
    <div className="grid gap-2">
      <p className="text-xs font-semibold tracking-wider text-grava uppercase">Elige cuántos últimos turnos quitar</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Cantidad de turnos a quitar">
        {opciones.map((n) => {
          const activo = n === cantidad;
          return (
            <button
              key={n}
              type="button"
              disabled={cargando}
              aria-pressed={activo}
              onClick={() => alElegir(n)}
              className={`rounded-xl border px-3.5 py-2 text-sm font-bold transition-colors ${
                activo ? "border-botella bg-botella text-papel" : "border-linea bg-white/80 text-tinta hover:border-botella/60"
              }`}
            >
              {n === 1 ? "Quitar 1 turno" : `Quitar ${n} turnos`}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function LineaDeTurnos({
  prevision,
  cargando,
  alElegir,
}: {
  prevision: PrevisionDeRecorte;
  cargando: boolean;
  alElegir: (n: number) => void;
}) {
  const todos = [
    ...prevision.turnosRestantes.map((t) => ({ ...t, quitado: false })),
    ...prevision.turnosQuitados.map((t) => ({ ...t, sinEmpezar: true, quitado: true })),
  ];
  return (
    <ol className="flex flex-wrap gap-2" aria-label="Turnos de la reserva">
      {todos.map((turno, indice) => {
        const desdeAqui = todos.length - indice;
        const elegible = indice >= 1 && turno.sinEmpezar && desdeAqui <= prevision.maximoQuitable;
        const estilo = turno.quitado
          ? "border-amber-400/90 bg-amber-50/90 text-amber-950"
          : "border-cancha/35 bg-cancha/10 text-cancha";
        return (
          <li key={turno.inicio}>
            <button
              type="button"
              disabled={!elegible || cargando}
              onClick={() => elegible && alElegir(desdeAqui)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm backdrop-blur-sm transition-colors disabled:cursor-default ${estilo}`}
            >
              <span className="font-mono font-bold tabular-nums">{horaEnLima(turno.inicio)} – {horaEnLima(turno.fin)}</span>
              <span className="text-xs font-semibold">{turno.quitado ? "Se libera" : "Se queda"}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function ResultadoPrincipal({ prevision }: { prevision: PrevisionDeRecorte }) {
  if (prevision.aDevolver !== "0.00") {
    return (
      <div className="flex items-baseline justify-between gap-4 rounded-xl border border-cancha/30 bg-cancha/10 px-4 py-3 text-cancha">
        <span className="font-semibold">A devolver al cliente</span>
        <span className="shrink-0 whitespace-nowrap font-mono text-xl font-black tabular-nums">{enSoles(prevision.aDevolver)}</span>
      </div>
    );
  }
  if (prevision.aCobrarAhora !== "0.00") {
    return (
      <div className="flex items-baseline justify-between gap-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-950">
        <span className="font-semibold">Falta cobrar ahora</span>
        <span className="shrink-0 whitespace-nowrap font-mono text-xl font-black tabular-nums">{enSoles(prevision.aCobrarAhora)}</span>
      </div>
    );
  }
  if (prevision.saldoRestante !== "0.00") {
    return (
      <div className="flex items-baseline justify-between gap-4 rounded-xl border border-linea bg-tiza px-4 py-3 text-tinta">
        <span className="font-semibold">Saldo para el check-in</span>
        <span className="shrink-0 whitespace-nowrap font-mono text-xl font-black tabular-nums">{enSoles(prevision.saldoRestante)}</span>
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-linea bg-tiza px-4 py-3 text-sm font-semibold text-tinta">
      Cuenta saldada: sin cobros ni devoluciones.
    </div>
  );
}

/** Línea de tiempo interactiva del partido + desglose por hora quitada + cuentas claras en soles. */
export function SelectorDeRecorte({
  prevision,
  cargando,
  alElegirCantidad,
}: {
  prevision: PrevisionDeRecorte;
  cargando: boolean;
  alElegirCantidad: (cantidad: number) => void;
}) {
  return (
    <div className="grid gap-4">
      <BotonesDeCantidad maximo={prevision.maximoQuitable} cantidad={prevision.cantidad} cargando={cargando} alElegir={alElegirCantidad} />
      <LineaDeTurnos prevision={prevision} cargando={cargando} alElegir={alElegirCantidad} />
      <div className="grid gap-1.5 rounded-xl border border-linea bg-white/75 p-3.5 text-sm">
        <p className="font-semibold text-tinta">Regla aplicada a cada hora quitada</p>
        <ul className="grid gap-1 text-grava">
          {prevision.turnosQuitados.map((turno) => (
            <li key={turno.inicio}>
              <strong className="font-mono text-tinta tabular-nums">{horaEnLima(turno.inicio)} – {horaEnLima(turno.fin)}</strong>
              {` · ${resumenDelTurnoQuitado(turno)}`}
            </li>
          ))}
        </ul>
      </div>
      <dl className="grid gap-1.5 rounded-xl bg-tiza px-4 py-3 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-grava">Precio del turno</dt>
          <dd className="flex shrink-0 flex-wrap justify-end gap-x-2 font-bold tabular-nums">
            <span className="whitespace-nowrap text-grava line-through">{enSoles(prevision.precioAnterior)}</span>
            <span className="whitespace-nowrap">{enSoles(prevision.precioNuevo)}</span>
          </dd>
        </div>
        <div className="flex justify-between gap-4"><dt className="text-grava">Retenido por regla</dt><dd className="shrink-0 whitespace-nowrap font-bold tabular-nums">{enSoles(prevision.retenido)}</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-grava">Ya pagado</dt><dd className="shrink-0 whitespace-nowrap font-bold tabular-nums">{enSoles(prevision.pagadoAntes)}</dd></div>
      </dl>
      <ResultadoPrincipal prevision={prevision} />
    </div>
  );
}
