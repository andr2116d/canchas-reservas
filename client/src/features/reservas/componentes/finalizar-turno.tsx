"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { RespuestaDeLaApi } from "@/compartido/api/enviar-json";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { horaEnLima } from "@/compartido/ui/fecha-en-lima";
import { BOTON_PRINCIPAL, TARJETA } from "@/compartido/ui/estilos";
import {
  confirmarCierre,
  revisarCierre,
  type OpcionesDeCierre,
  type RangoDeTurno,
  type RevisionDelCierre,
  type TurnoFinalizado,
} from "../servicios/finalizacion.api";
import { mensajeDeRecepcion } from "../servicios/recepcion.api";
import { AccionNoDisponible } from "./accion-no-disponible";
import { MomentoDelTermino } from "./momento-del-termino";
import { describirRangos, TurnosDelCierre } from "./turnos-del-cierre";

function proximoCambioMs(datos: RevisionDelCierre): number | null {
  const ahora = Date.parse(datos.ahora);
  const hitos = [Date.parse(datos.fin), ...(datos.turnosPorLiberar ?? []).map((t) => Date.parse(t.inicio))];
  const futuros = hitos.filter((ms) => Number.isFinite(ms) && ms >= ahora);
  if (futuros.length === 0) return null;
  const espera = Math.min(...futuros) - ahora;
  return espera < 2 ** 31 - 100 ? espera + 100 : null;
}

function useRevisionDelCierre(codigo: string) {
  const [revision, fijarRevision] = useState<RevisionDelCierre>();
  const [error, fijarError] = useState("");
  const [rechazo, fijarRechazo] = useState<Exclude<RespuestaDeLaApi<unknown>, { tipo: "aceptado" }>>();
  const [intento, fijarIntento] = useState(0);
  const recargar = useCallback(() => {
    fijarRechazo(undefined);
    fijarIntento((n) => n + 1);
  }, []);

  useEffect(() => {
    const solicitud = new AbortController();
    let reloj: ReturnType<typeof setTimeout>;

    async function cargar() {
      const respuesta = await revisarCierre(codigo, solicitud.signal);
      if (solicitud.signal.aborted) return;
      if (respuesta.tipo !== "aceptado") {
        fijarRechazo(respuesta);
        fijarError(mensajeDeRecepcion(respuesta));
        return;
      }
      fijarRevision(respuesta.cuerpo);
      const espera = proximoCambioMs(respuesta.cuerpo);
      if (espera !== null) reloj = setTimeout(() => void cargar(), espera);
    }

    void cargar();
    return () => {
      solicitud.abort();
      clearTimeout(reloj);
    };
  }, [codigo, intento]);

  return { revision, rechazo, error, fijarError, recargar };
}

function AvisoDeLiberacion({ codigo, turnos }: { codigo: string; turnos: RangoDeTurno[] }) {
  return (
    <div className="grid gap-1.5 rounded-xl border border-amber-300/80 bg-amber-50/90 p-3.5 text-sm text-amber-950">
      <p className="font-semibold">Quedarán libres para otros jugadores: {describirRangos(turnos)}.</p>
      <p>
        No se devuelve dinero porque el turno se cobra completo al hacer check-in. Si el cliente pide devolución, usa{" "}
        <Link href={`/recepcion/reservas/${encodeURIComponent(codigo)}/quitar-turnos`} className="font-bold underline">
          Quitar turnos
        </Link>
        .
      </p>
      <p className="text-xs text-amber-900/90">Esta acción no se puede deshacer: si vuelven, tendrán que reservar de nuevo.</p>
    </div>
  );
}

function OpcionDeLiberacion({
  codigo,
  turnos,
  liberando,
  alCambiar,
}: {
  codigo: string;
  turnos: RangoDeTurno[];
  liberando: boolean;
  alCambiar: (valor: boolean) => void;
}) {
  if (turnos.length === 0) return null;
  return (
    <>
      <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-borde bg-white/70 p-3">
        <input
          type="checkbox"
          className="mt-1"
          checked={liberando}
          onChange={(evento) => alCambiar(evento.target.checked)}
        />
        <span className="grid gap-0.5">
          <span className="font-semibold text-tinta">Se fueron antes y quieren liberar las horas sin empezar</span>
          <span className="text-xs text-tinta-suave">Solo se liberan los turnos que todavía no empezaron ({describirRangos(turnos)}).</span>
        </span>
      </label>
      {liberando && <AvisoDeLiberacion codigo={codigo} turnos={turnos} />}
    </>
  );
}

function Confirmacion({ revision, ocupado, liberando, alCambiarLiberacion, alConfirmar }: {
  revision: RevisionDelCierre;
  ocupado: boolean;
  liberando: boolean;
  alCambiarLiberacion: (valor: boolean) => void;
  alConfirmar: (opciones?: string | OpcionesDeCierre) => void;
}) {
  const [usarHoraManual, fijarHoraManual] = useState(false);
  const porLiberar = revision.turnosPorLiberar ?? [];

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (liberando && porLiberar.length > 0) {
      alConfirmar({ liberarTurnos: true, liberarDesde: porLiberar[0].inicio });
      return;
    }
    const hora = new FormData(evento.currentTarget).get("finReal");
    alConfirmar(hora ? `${hora}:00-05:00` : undefined);
  }

  return (
    <form onSubmit={enviar}>
      <fieldset disabled={ocupado} className="grid gap-3">
        <p>La hora real se registrará cuando confirmes el cierre.</p>
        <OpcionDeLiberacion codigo={revision.codigo} turnos={porLiberar} liberando={liberando} alCambiar={alCambiarLiberacion} />
        {revision.puedeEditarHora && (
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={usarHoraManual} onChange={(evento) => fijarHoraManual(evento.target.checked)} />
            Indicar otra hora real de término
          </label>
        )}
        {revision.puedeEditarHora && usarHoraManual && <MomentoDelTermino revision={revision} />}
        <button type="submit" className={`${BOTON_PRINCIPAL} justify-self-start`}>
          {liberando && porLiberar.length > 0 ? "Confirmar que se fueron antes" : "Confirmar finalización"}
        </button>
      </fieldset>
    </form>
  );
}

function ResultadoDelCierre({ codigo, cierre }: { codigo: string; cierre: TurnoFinalizado }) {
  const liberados = cierre.turnosLiberados ?? [];
  return (
    <section className={`${TARJETA} grid gap-2`}>
      <h2 className="text-xl font-bold text-cancha">Turno finalizado</h2>
      <p role="status">
        Reserva {codigo} · Hora real de término {horaEnLima(cierre.finReal)}.
        {liberados.length > 0 && ` Quedaron libres para otros jugadores: ${describirRangos(liberados)}. No se registró devolución.`}
      </p>
    </section>
  );
}

export function FinalizarTurno({ codigo }: { codigo: string }) {
  const { revision, rechazo, error, fijarError, recargar } = useRevisionDelCierre(codigo);
  const [cierre, fijarCierre] = useState<TurnoFinalizado>();
  const [ocupado, fijarOcupado] = useState(false);
  const [liberando, fijarLiberando] = useState(false);

  async function finalizar(opciones?: string | OpcionesDeCierre) {
    if (!revision) return;
    fijarError("");
    fijarOcupado(true);
    try {
      const pedido = typeof opciones === "string" ? { finReal: opciones } : opciones;
      const respuesta = await confirmarCierre(codigo, { ...pedido, finVisto: revision.fin });
      if (respuesta.tipo === "aceptado") fijarCierre(respuesta.cuerpo);
      else {
        fijarError(mensajeDeRecepcion(respuesta));
        if (respuesta.tipo === "rechazado" && respuesta.estado === 409) recargar();
      }
    } finally {
      fijarOcupado(false);
    }
  }

  if (cierre) return <ResultadoDelCierre codigo={codigo} cierre={cierre} />;
  if (!revision) return rechazo ? <AccionNoDisponible codigo={codigo} respuesta={rechazo} alConsultar={recargar} /> : <CargaDeContenido texto="Revisando la reserva…" />;

  const faltantes = Object.values(revision.faltantes);
  const hayTurnosPorLiberar = (revision.turnosPorLiberar?.length ?? 0) > 0;
  return (
    <section className={`${TARJETA} grid gap-4`} aria-labelledby="revision-del-cierre">
      <h2 id="revision-del-cierre" className="text-xl font-bold text-cancha">Revisión de la reserva {codigo}</h2>
      <p>Hora programada de fin {horaEnLima(revision.fin)}.</p>
      <TurnosDelCierre turnos={revision.turnos ?? []} ahora={revision.ahora} liberando={liberando && hayTurnosPorLiberar} />
      {error && <p role="alert" className="text-error">{error}</p>}
      {faltantes.length > 0 ? (
        <ul className="list-disc pl-5 text-error">
          {faltantes.map((faltante) => <li key={faltante}>{faltante}</li>)}
        </ul>
      ) : (
        <Confirmacion
          revision={revision} ocupado={ocupado}
          liberando={liberando && hayTurnosPorLiberar}
          alCambiarLiberacion={fijarLiberando}
          alConfirmar={finalizar}
        />
      )}
    </section>
  );
}
