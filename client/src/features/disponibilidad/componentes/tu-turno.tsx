import Link from "next/link";
import { NOMBRE_DEL_TIPO, type TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import { RUTA_DE_ACCESO } from "@/compartido/sesion/destino-de-sesion";
import { conElTurno, RUTA_DE_CONFIRMACION, RUTA_SIN_CUENTA } from "@/compartido/sesion/turno-elegido";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { diaLargo, enSoles } from "@/compartido/ui/textos-del-local";
import type { CanchaDelMapa, TurnoDelMapa } from "../servicios/disponibilidad";
import { EnlaceQueAbreLaVentana } from "@/compartido/sesion/enlace-que-abre-la-ventana";

/** Quién mira el mapa: cambia lo que se puede hacer con el turno elegido. */
export type ContextoDelMapa = "publico" | "jugador" | "recepcion";

export interface TurnoParaMostrar {
  tipo: TipoDeCancha;
  turno: Pick<TurnoDelMapa, "desde" | "hasta" | "precio" | "adelanto"> & { turnos?: number };
  cancha: CanchaDelMapa;
}

interface DuracionEnMapa {
  valor: number;
  maximo: number;
  duracionHoras: number;
  alElegir: (turnos: number) => void;
}

interface TuTurnoProps {
  contexto: ContextoDelMapa;
  fecha: string;
  porcentaje: number | null;
  elegido?: TurnoParaMostrar;
  /** Solo en recepción: cuántos turnos seguidos libres se pueden juntar desde el elegido. */
  duracion?: DuracionEnMapa;
  /** Por qué se quitó el turno elegido, como «ya no está libre». */
  aviso?: string;
  /** Qué hacer mientras no hay turno elegido; por defecto, tocar uno libre del mapa. */
  sinTurno?: string;
  /** Sin esto no se ofrece «Cerrar»: el turno queda siempre a la vista. */
  alCerrar?: () => void;
}

/** Qué se puede hacer con el turno elegido según quién mira: ingresar, crear la cuenta o reservarlo. */
export function AccionesDelTurno({ contexto, fecha, elegido }: { contexto: ContextoDelMapa; fecha: string; elegido: TurnoParaMostrar }) {
  const { turno, cancha } = elegido;
  const elegidoEnLaDireccion = { canchaId: cancha.id, fecha, desde: turno.desde, ...(turno.turnos && turno.turnos > 1 && { turnos: turno.turnos }) };
  if (contexto === "publico") {
    return (
      <div className="flex flex-col gap-2">
        <p className="tu-turno__detalle text-sm text-grava">Tu elección se conserva al ingresar o crear una cuenta.</p>
        <div className="acciones-del-turno__enlaces flex flex-wrap gap-2">
          <EnlaceQueAbreLaVentana href={conElTurno(RUTA_DE_ACCESO, elegidoEnLaDireccion)} className={BOTON_PRINCIPAL}>Ingresar para reservar</EnlaceQueAbreLaVentana>
          <EnlaceQueAbreLaVentana href={conElTurno("/registro", elegidoEnLaDireccion)} className={BOTON_SECUNDARIO}>Crear cuenta</EnlaceQueAbreLaVentana>
        </div>
        <Link href={conElTurno(RUTA_SIN_CUENTA, elegidoEnLaDireccion)} className="inline-flex min-h-10 items-center self-start text-sm font-bold text-botella underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-botella">
          Continuar sin crear cuenta
        </Link>
      </div>
    );
  }
  if (contexto === "jugador") {
    return (
      <div className="flex flex-col gap-2">
        <Link href={conElTurno(RUTA_DE_CONFIRMACION, elegidoEnLaDireccion)} className={BOTON_PRINCIPAL}>
          Reservar {cancha.nombre} · {turno.desde}–{turno.hasta}
        </Link>
        <p className="tu-turno__detalle text-xs text-grava">Antes de confirmar ves la regla de cancelación. Todavía no se cobra nada.</p>
      </div>
    );
  }
  return <Link href={conElTurno("/recepcion/disponibilidad/reservar", elegidoEnLaDireccion)} className={BOTON_PRINCIPAL}>Reservar {cancha.nombre} · {turno.desde}–{turno.hasta}</Link>;
}

function DuracionDeRecepcion({ duracion }: { duracion: DuracionEnMapa }) {
  const { valor, maximo, duracionHoras, alElegir } = duracion;
  if (maximo <= 1) return null;
  const etiqueta = (n: number) => `${n === 1 ? "1 turno" : `${n} turnos seguidos`} (${n * duracionHoras} h)`;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-bold text-cancha">Turnos seguidos</span>
        <span className="text-grava tabular-nums">Hasta {maximo} libres</span>
      </div>
      {maximo <= 5 ? (
        <div role="group" aria-label="Turnos seguidos" className="grid grid-flow-col gap-1 rounded-xl bg-tiza p-1">
          {Array.from({ length: maximo }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={n === valor}
              aria-label={etiqueta(n)}
              onClick={() => alElegir(n)}
              className="min-h-10 rounded-lg px-2 text-sm font-extrabold tabular-nums transition-colors aria-pressed:bg-cancha aria-pressed:text-papel hover:bg-papel/80 focus-visible:outline-2 focus-visible:outline-botella"
            >
              {duracionHoras === 1 ? `${n} h` : `${n} t`}
            </button>
          ))}
        </div>
      ) : (
        <div role="group" aria-label="Turnos seguidos" className="flex items-center justify-between gap-2 rounded-xl bg-tiza p-1.5">
          <button type="button" aria-label="Quitar un turno" disabled={valor <= 1} onClick={() => alElegir(valor - 1)} className="grid size-10 place-items-center rounded-lg bg-papel text-lg font-black text-cancha disabled:opacity-40">−</button>
          <span aria-live="polite" className="text-center text-sm font-extrabold text-cancha tabular-nums">
            {valor} {valor === 1 ? "turno" : "turnos"} ({valor * duracionHoras} h)
          </span>
          <button type="button" aria-label="Sumar un turno" disabled={valor >= maximo} onClick={() => alElegir(valor + 1)} className="grid size-10 place-items-center rounded-lg bg-papel text-lg font-black text-cancha disabled:opacity-40">+</button>
        </div>
      )}
    </div>
  );
}

function Detalle({ fecha, porcentaje, elegido, duracion }: { fecha: string; porcentaje: number | null; elegido: TurnoParaMostrar; duracion?: DuracionEnMapa }) {
  const { turno, cancha, tipo } = elegido;
  return (
    <>
      <h2 className="font-titular text-3xl leading-none font-black text-cancha">
        {cancha.nombre}
        <span className="block tabular-nums">{turno.desde}–{turno.hasta}</span>
      </h2>
      {turno.turnos && turno.turnos > 1 && (
        <p className="w-fit rounded-full bg-capitan/55 px-2.5 py-0.5 text-xs font-extrabold text-cancha">
          {turno.turnos} turnos seguidos
        </p>
      )}
      {duracion && <DuracionDeRecepcion duracion={duracion} />}
      <dl className="tu-turno__detalle grid gap-1.5 text-sm">
        <div className="flex justify-between gap-3"><dt className="text-grava">Fecha</dt><dd className="font-semibold first-letter:uppercase">{diaLargo(fecha)}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-grava">Cancha</dt><dd className="font-semibold">{NOMBRE_DEL_TIPO[tipo]} · {cancha.tieneIluminacion ? "con luz" : "solo luz natural"}</dd></div>
      </dl>
      <div>
        <p className="tu-turno__precio font-titular text-5xl leading-none font-black text-cancha tabular-nums">{enSoles(turno.precio)}</p>
        <p className="tu-turno__detalle text-sm text-grava">Precio final del turno, con IGV.</p>
      </div>
      <p className="tu-turno__detalle rounded-xl bg-tiza px-3 py-2 text-sm">
        {turno.adelanto && porcentaje !== null ? (
          <>Lo separas con <strong className="tabular-nums">{enSoles(turno.adelanto)}</strong> de adelanto ({porcentaje} %) o pagando el total. El resto se paga en el local.</>
        ) : (
          "El adelanto para separarlo todavía no está definido."
        )}
      </p>
    </>
  );
}

/** El turno elegido con su precio y su adelanto: al costado del mapa o, en el celular, desde abajo. */
export function TuTurno({ contexto, fecha, porcentaje, elegido, duracion, aviso, sinTurno, alCerrar }: TuTurnoProps) {
  return (
    <aside aria-label="Tu turno" data-elegido={elegido ? "" : undefined} className="tu-turno flex flex-col gap-4 rounded-2xl border border-linea bg-papel p-5 shadow-sm">
      <div aria-live="polite" className="contents">
        {aviso && <p className="rounded-xl bg-[#fbf1dc] px-3 py-2 text-sm font-semibold text-[#7a4e00]">{aviso}</p>}
        {elegido ? (
          <Detalle fecha={fecha} porcentaje={porcentaje} elegido={elegido} duracion={contexto === "recepcion" ? duracion : undefined} />
        ) : (
          <>
            <h2 className="font-titular text-3xl font-black text-cancha">Tu turno</h2>
            <p className="text-sm text-grava">
              {sinTurno ?? <>Toca un turno <strong className="text-botella">Libre</strong> para ver su precio y con cuánto se separa.</>}
            </p>
          </>
        )}
      </div>
      {elegido && <AccionesDelTurno contexto={contexto} fecha={fecha} elegido={elegido} />}
      {elegido && alCerrar && <button type="button" onClick={alCerrar} className={`${BOTON_SECUNDARIO} lg:hidden`}>Cerrar</button>}
    </aside>
  );
}
