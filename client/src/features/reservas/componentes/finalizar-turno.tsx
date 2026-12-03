"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { horaEnLima } from "@/compartido/ui/fecha-en-lima";
import { BOTON_PRINCIPAL, TARJETA } from "@/compartido/ui/estilos";
import { confirmarCierre, revisarCierre, type RevisionDelCierre, type TurnoFinalizado } from "../servicios/finalizacion.api";
import { mensajeDeRecepcion } from "../servicios/recepcion.api";

function useRevisionDelCierre(codigo: string) {
  const [revision, fijarRevision] = useState<RevisionDelCierre>();
  const [error, fijarError] = useState("");

  useEffect(() => {
    const solicitud = new AbortController();
    let reloj: ReturnType<typeof setTimeout>;

    async function cargar() {
      const respuesta = await revisarCierre(codigo, solicitud.signal);
      if (solicitud.signal.aborted) return;
      if (respuesta.tipo !== "aceptado") {
        fijarError(mensajeDeRecepcion(respuesta));
        return;
      }
      const datos = respuesta.cuerpo;
      fijarRevision(datos);
      const hastaFin = Date.parse(datos.fin) - Date.parse(datos.ahora);
      if (hastaFin >= 0 && hastaFin < 2 ** 31 - 100) {
        reloj = setTimeout(() => void cargar(), hastaFin + 100);
      }
    }

    void cargar();
    return () => {
      solicitud.abort();
      clearTimeout(reloj);
    };
  }, [codigo]);

  return { revision, error, fijarError };
}

function Confirmacion({ revision, ocupado, alConfirmar }: {
  revision: RevisionDelCierre;
  ocupado: boolean;
  alConfirmar: (finReal?: string) => void;
}) {
  const [usarHoraManual, fijarHoraManual] = useState(false);
  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const hora = new FormData(evento.currentTarget).get("finReal");
    alConfirmar(hora ? `${hora}:00-05:00` : undefined);
  }
  return (
    <form onSubmit={enviar}>
      <fieldset disabled={ocupado} className="grid gap-3">
        <p>La hora real se registrará cuando confirmes el cierre.</p>
        {revision.puedeEditarHora && (
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={usarHoraManual} onChange={(evento) => fijarHoraManual(evento.target.checked)} />
            Indicar otra hora real de término
          </label>
        )}
        {revision.puedeEditarHora && usarHoraManual && (
          <label className="grid gap-1">
            Fecha y hora real de término (Lima)
            <input name="finReal" type="datetime-local" required className="w-fit rounded-lg border border-linea p-2" />
          </label>
        )}
        <button type="submit" className={`${BOTON_PRINCIPAL} justify-self-start`}>Confirmar finalización</button>
      </fieldset>
    </form>
  );
}

export function FinalizarTurno({ codigo }: { codigo: string }) {
  const { revision, error, fijarError } = useRevisionDelCierre(codigo);
  const [cierre, fijarCierre] = useState<TurnoFinalizado>();
  const [ocupado, fijarOcupado] = useState(false);

  async function finalizar(finReal?: string) {
    fijarError("");
    fijarOcupado(true);
    try {
      const respuesta = await confirmarCierre(codigo, finReal);
      if (respuesta.tipo === "aceptado") fijarCierre(respuesta.cuerpo);
      else fijarError(mensajeDeRecepcion(respuesta));
    } finally {
      fijarOcupado(false);
    }
  }

  if (cierre) return (
    <section className={TARJETA}>
      <h2 className="text-xl font-bold text-cancha">Turno finalizado</h2>
      <p role="status">Reserva {codigo} · Hora real de término {horaEnLima(cierre.finReal)}.</p>
    </section>
  );
  if (!revision) return error ? <p role="alert" className="text-error">{error}</p> : <CargaDeContenido texto="Revisando la reserva…" />;

  const faltantes = Object.values(revision.faltantes);
  return (
    <section className={`${TARJETA} grid gap-4`} aria-labelledby="revision-del-cierre">
      <h2 id="revision-del-cierre" className="text-xl font-bold text-cancha">Revisión de la reserva {codigo}</h2>
      <p>Hora programada de fin {horaEnLima(revision.fin)}.</p>
      {error && <p role="alert" className="text-error">{error}</p>}
      {faltantes.length > 0 ? (
        <ul className="list-disc pl-5 text-error">
          {faltantes.map((faltante) => <li key={faltante}>{faltante}</li>)}
        </ul>
      ) : (
        <Confirmacion revision={revision} ocupado={ocupado} alConfirmar={finalizar} />
      )}
    </section>
  );
}
