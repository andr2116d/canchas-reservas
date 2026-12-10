"use client";

import Link from "next/link";
import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import { direccionDeLaEleccion } from "@/compartido/sitio/direccion-de-reservar";
import { sumarDias } from "@/compartido/ui/fecha-en-lima";
import { diaLargo, enSoles } from "@/compartido/ui/textos-del-local";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { fechasEntre, nombreCorto, numeroDelDia } from "../../utilidades/fechas-de-la-tira";
import { duraUnaHora, notaDelCobro, rangoDelTurno } from "../../utilidades/duracion-del-turno";
import type { HoraDelTipo } from "../../utilidades/turnos-por-hora";
import { type Franja, franjaDe } from "../../utilidades/franjas-del-dia";
import { SelectorDeFranja } from "./selector-de-franja";
import { useAltoQueSeDespliega } from "../../hooks/use-alto-que-se-despliega";
import { usePartido } from "./contexto-del-partido";

const SIN_TURNOS = { CERRADO: "El local no abre este día. Elige otro.", SIN_HORARIO: "Pronto publicaremos el horario de atención." } as const;
const ESTILO_DE_ELEGIR = "boton-del-sitio boton-del-sitio--reservar boton-del-sitio--grande w-full";

/** «hoy», «mañana» o «el miércoles 25». */
function cuando(fecha: string, hoy: string): string {
  if (fecha === hoy) return "hoy";
  if (fecha === sumarDias(hoy, 1)) return "mañana";
  return `el ${diaLargo(fecha).replace(/ de \S+$/, "").replace(",", "")}`;
}

const libresEnPalabras = (n: number) => (n === 1 ? "1 cancha libre" : `${n} canchas libres`);

function DiasDeLaSemana() {
  const { mapa, elegirFecha, fechaElegida } = usePartido();
  if (!mapa) return null;
  const dias = fechasEntre(mapa.hoy, sumarDias(mapa.hoy, 6) < mapa.ultimaFecha ? sumarDias(mapa.hoy, 6) : mapa.ultimaFecha);
  return (
    <div role="group" aria-label="Día" className="grid grid-cols-7 gap-1">
      {dias.map((dia) => (
        <button key={dia} type="button" aria-pressed={dia === fechaElegida} aria-label={diaLargo(dia)} onClick={() => elegirFecha(dia)} className="arma-tu-partido__dia">
          <span className="text-[0.7rem] font-semibold capitalize">{nombreCorto(dia, mapa.hoy)}</span>
          <span className="font-titular text-2xl leading-none font-extrabold tabular-nums">{numeroDelDia(dia)}</span>
        </button>
      ))}
    </div>
  );
}

const libresDeLaHora = ({ libres }: HoraDelTipo) => (libres === 0 ? "lleno" : libres === 1 ? "1 libre" : `${libres} libres`);

/** Lo que dice de una hora un lector de pantalla: el turno, si cruza a la noche o es corto, y cuántas quedan. */
function etiquetaDeLaHora(hora: HoraDelTipo): string {
  const partes = [duraUnaHora(hora) ? hora.desde : `${hora.desde} a ${hora.hasta}`];
  if (hora.franja === "MIXTA") partes.push("empieza de día y termina de noche");
  if (hora.corto) partes.push("turno corto");
  return [...partes, libresDeLaHora(hora)].join(", ");
}

function Luna() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3" fill="currentColor"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>;
}

/** Hasta cuándo va un turno que no dura una hora: con luna si termina de noche, y «corto» si es el del final. */
function HastaCuando({ hora }: { hora: HoraDelTipo }) {
  return (
    <span className="flex items-center gap-1 text-[0.7rem] font-semibold">
      a {hora.hasta}{hora.franja === "MIXTA" && <Luna />}{hora.corto && <span className="arma-tu-partido__corto">corto</span>}
    </span>
  );
}

function HorasDeLaFranja({ horas, elegida, alElegir, deshabilitadas }: {
  horas: HoraDelTipo[]; elegida?: string; alElegir: (desde: string) => void; deshabilitadas: boolean;
}) {
  // Con turnos de más de una hora, cada hora dice hasta cuándo va y necesita más ancho.
  const largas = horas.some((hora) => !duraUnaHora(hora));
  return (
    <div role="group" aria-label="Hora de inicio" className={`grid gap-1.5 ${largas ? "grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))]" : "grid-cols-[repeat(auto-fill,minmax(4.25rem,1fr))]"}`}>
      {horas.map((hora) => (
        <button key={hora.desde} type="button" aria-pressed={hora.desde === elegida} disabled={deshabilitadas || hora.libres === 0} aria-label={etiquetaDeLaHora(hora)} onClick={() => alElegir(hora.desde)} className="arma-tu-partido__hora">
          <span className="font-titular text-xl leading-none font-extrabold tabular-nums">{hora.desde}</span>
          {!duraUnaHora(hora) && <HastaCuando hora={hora} />}
          <span className="text-[0.7rem]">{hora.libres === 0 ? "Lleno" : `${hora.libres} ${hora.libres === 1 ? "libre" : "libres"}`}</span>
        </button>
      ))}
    </div>
  );
}

/** Mientras llega otro día, el botón espera; si la consulta falló, deja volver a intentarla. */
function EsperaDelDia({ fecha }: { fecha: string }) {
  const { cargando, error, elegirFecha } = usePartido();
  if (!cargando && error)
    return <button type="button" onClick={() => elegirFecha(fecha)} className={ESTILO_DE_ELEGIR}>Volver a intentar</button>;
  return (
    <button type="button" disabled aria-busy={cargando} className={`${ESTILO_DE_ELEGIR} opacity-60`}>
      <TextoDeEnvio enviando={cargando} texto="Elegir cancha" textoAlEnviar="Buscando turnos libres…" />
    </button>
  );
}

/** Lo que resulta de lo elegido y el paso siguiente: elegir la cancha en la página de reservar. */
function Resultado({ cambiandoDia }: { cambiandoDia: boolean }) {
  const partido = usePartido();
  const { mapa, tipo, hora, elegida, fechaElegida } = partido;
  if (!mapa || !tipo) return null;
  const espera = cambiandoDia && fechaElegida ? <EsperaDelDia fecha={fechaElegida} /> : undefined;
  const siguiente = sumarDias(mapa.fecha, 1);
  const verElSiguiente = siguiente <= mapa.ultimaFecha && (
    <button type="button" onClick={() => partido.elegirFecha(siguiente)} className="boton-del-sitio boton-del-sitio--vidrio w-fit">Ver el día siguiente</button>
  );
  if (mapa.local !== "ABIERTO") return espera ?? <div className="flex flex-col gap-3"><p className="text-tiza">{SIN_TURNOS[mapa.local]}</p>{mapa.local === "CERRADO" && verElSiguiente}</div>;
  if (tipo.estado === "SIN_TARIFA") return espera ?? <p className="text-tiza">{NOMBRE_DEL_TIPO[tipo.tipo]} todavía no tiene precio: pronto se podrá reservar.</p>;
  if (!hora) return espera ?? <div className="flex flex-col gap-3"><p className="text-tiza">Ya no quedan horas con canchas libres este día.</p>{verElSiguiente}</div>;
  const nota = notaDelCobro(hora, tipo.inicioDeLaNoche);
  return (
    <div className="flex flex-col gap-4 border-t border-white/15 pt-4">
      <div aria-live="polite" className="flex items-end justify-between gap-4">
        <p className="flex flex-col text-tiza">
          <strong className="text-lg leading-tight text-papel">{hora.libres === 0 ? "No quedan canchas libres" : libresEnPalabras(hora.libres)}</strong>{" "}
          <span>{cuando(mapa.fecha, mapa.hoy)} {duraUnaHora(hora) ? `a las ${hora.desde}` : rangoDelTurno(hora)}</span>
        </p>
        <p className="flex flex-col items-end text-right text-tiza">
          <span className="whitespace-nowrap"><strong className="font-titular text-3xl leading-none font-black text-capitan tabular-nums">{enSoles(hora.precio)}</strong> el turno</span>{" "}
          {hora.adelanto && <span className="text-sm whitespace-nowrap">separas con {enSoles(hora.adelanto)}</span>}
        </p>
      </div>
      {nota && <p className="-mt-1 text-sm text-tiza/80">{nota}</p>}
      {espera ?? <Link href={direccionDeLaEleccion({ fecha: mapa.fecha, tipo: tipo.tipo, desde: hora.desde, canchaId: elegida?.id })} className={ESTILO_DE_ELEGIR}>Elegir cancha <span aria-hidden="true">→</span></Link>}
    </div>
  );
}

/**
 * Sobre la foto de la portada: cuántos juegan, el día, de día o de noche y la hora, con cuántas
 * canchas quedan libres al momento. Se despliega hacia abajo y lleva a reservar con lo elegido.
 */
export function ArmaTuPartido() {
  const partido = usePartido();
  const { mapa, tipo, horas, hora, fechaElegida } = partido;
  const cambiandoDia = mapa?.fecha !== fechaElegida;
  // La franja es la de la hora elegida: así el cierre siempre habla de lo que se ve.
  const franja = hora ? franjaDe(hora) : horas[0] && franjaDe(horas[0]);
  // Al cambiar de franja se elige su primera hora con canchas libres; si está llena, su primera hora.
  const elegirFranja = (elegida: Franja) => {
    const deLaFranja = horas.filter((h) => franjaDe(h) === elegida);
    const primera = deLaFranja.find((h) => h.libres > 0) ?? deLaFranja[0];
    if (primera) partido.elegirHora(primera.desde);
  };
  const { contenido, estilo } = useAltoQueSeDespliega<HTMLDivElement>();
  return (
    <form aria-label="Arma tu partido" onSubmit={(evento) => evento.preventDefault()} className="arma-tu-partido">
      <div className="arma-tu-partido__despliegue" style={estilo}>
        <div ref={contenido} className="arma-tu-partido__contenido">
          <h2 className="font-titular text-4xl leading-none font-black text-papel">Arma tu partido</h2>
          {partido.error && <p role="alert" className="rounded-xl bg-error-fondo px-3 py-2 font-semibold text-error">{partido.error}</p>}
          {!mapa && !partido.error && <p className="text-tiza">Buscando turnos libres…</p>}
          {mapa && mapa.tipos.length > 1 && (
            <div role="group" aria-label="Cuántos juegan" className="arma-tu-partido__opciones">
              {mapa.tipos.map((t) => (
                <button key={t.tipo} type="button" aria-pressed={t.tipo === tipo?.tipo} onClick={() => partido.elegirTipo(t.tipo)} className="selector-de-tipo">
                  {NOMBRE_DEL_TIPO[t.tipo]}
                </button>
              ))}
            </div>
          )}
          <DiasDeLaSemana />
          {franja && <SelectorDeFranja horas={horas} vista={franja} alElegir={elegirFranja} className="arma-tu-partido__opciones" deshabilitada={cambiandoDia} />}
          {franja && <HorasDeLaFranja horas={horas.filter((h) => franjaDe(h) === franja)} elegida={cambiandoDia ? undefined : hora?.desde} alElegir={partido.elegirHora} deshabilitadas={cambiandoDia} />}
          <Resultado cambiandoDia={cambiandoDia} />
        </div>
      </div>
    </form>
  );
}
