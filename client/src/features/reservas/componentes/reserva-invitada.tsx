"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { EncabezadoDeLaReserva } from "@/compartido/reservas/encabezado-de-la-reserva";
import { useAvisar } from "@/compartido/ui/avisos-flotantes";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, TARJETA } from "@/compartido/ui/estilos";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { abrirReservaInvitada, consultarReservaInvitada, vincularReservaInvitada } from "../servicios/reserva-invitada.api";
import type { MiReserva } from "../servicios/reservas";
import { ReservaSeparada } from "./reserva-separada";

const FORMATO_CLAVE = /^[A-Za-z0-9_-]{43}$/;
const VOLVER_INICIO = { href: "/", texto: "Inicio" };

type Estado =
  | { tipo: "cargando" }
  | { tipo: "lista"; reserva: MiReserva }
  | { tipo: "sin-acceso" }
  | { tipo: "error"; mensaje: string };

interface ReservaInvitadaProps {
  codigo: string;
  direccion: string | null;
  tieneCuentaJugador: boolean;
}

function TarjetaSinAcceso() {
  return (
    <>
      <EncabezadoDeLaReserva titulo="Tu reserva" volver={VOLVER_INICIO} />
      <div className="envoltura-del-sitio pb-16">
        <section role="alert" className={`${TARJETA} flex max-w-xl flex-col items-start gap-4`}>
          <h2 className="font-titular text-3xl font-black text-cancha">Abre tu enlace privado</h2>
          <p className="text-sm text-tinta">
            Para ver esta reserva, pagarla o descargar tu comprobante necesitas entrar desde el enlace privado que enviamos a tu correo.
          </p>
          <Link href="/" className={BOTON_PRINCIPAL}>Ir al inicio</Link>
        </section>
      </div>
    </>
  );
}

function AvisoDeEnlace({ codigo, tieneCuentaJugador }: { codigo: string; tieneCuentaJugador: boolean }) {
  const avisar = useAvisar();
  const [vinculando, setVinculando] = useState(false);
  const [vinculada, setVinculada] = useState(false);
  const [error, setError] = useState<string>();

  async function guardarEnCuenta() {
    setVinculando(true);
    setError(undefined);
    const res = await vincularReservaInvitada(codigo);
    setVinculando(false);
    if (res.tipo === "vinculada") {
      setVinculada(true);
      return avisar("Reserva guardada en Mis reservas.");
    }
    setError(res.mensaje);
  }

  return (
    <div className="envoltura-del-sitio pb-12">
      <section className={`${TARJETA} flex flex-wrap items-center justify-between gap-4`}>
        <div className="flex max-w-xl flex-col gap-1">
          <h2 className="font-titular text-xl font-black text-cancha">
            {tieneCuentaJugador ? "Guarda esta reserva en tu cuenta" : "Conserva el enlace de tu correo"}
          </h2>
          <p className="text-sm text-grava">
            {tieneCuentaJugador
              ? "Podrás consultarla y descargar sus comprobantes desde Mis reservas sin cambiar su titular."
              : "Te enviamos el enlace privado a tu correo para volver cuando quieras. Si luego creas una cuenta, podrás guardarla desde ahí."}
          </p>
          {error && <p role="alert" className="text-sm font-semibold text-error">{error}</p>}
        </div>
        {tieneCuentaJugador ? (
          vinculada ? (
            <Link href={`/inicio/mis-reservas/${codigo}`} className={BOTON_PRINCIPAL}>Ver en Mis reservas</Link>
          ) : (
            <button type="button" onClick={() => void guardarEnCuenta()} disabled={vinculando} className={BOTON_SECUNDARIO}>
              <TextoDeEnvio enviando={vinculando} texto="Guardar en Mis reservas" textoAlEnviar="Guardando…" />
            </button>
          )
        ) : (
          <Link href="/registro" className={BOTON_SECUNDARIO}>Crear cuenta gratis</Link>
        )}
      </section>
    </div>
  );
}

function useAccesoInvitado(codigo: string) {
  const [estado, setEstado] = useState<Estado>({ tipo: "cargando" });
  const cargar = useCallback(async () => {
    const res = await consultarReservaInvitada(codigo);
    if (res.tipo === "lista") return setEstado({ tipo: "lista", reserva: res.reserva });
    if (res.tipo === "sin-acceso") return setEstado({ tipo: "sin-acceso" });
    setEstado({ tipo: "error", mensaje: res.mensaje });
  }, [codigo]);

  useEffect(() => {
    let activo = true;
    async function iniciar() {
      const clave = window.location.hash.replace(/^#/, "");
      if (FORMATO_CLAVE.test(clave)) {
        window.history.replaceState(null, "", window.location.pathname);
        const abierta = await abrirReservaInvitada(codigo, clave);
        if (!activo) return;
        if (abierta.tipo === "invalida") return setEstado({ tipo: "sin-acceso" });
      }
      if (activo) await cargar();
    }
    void iniciar();
    return () => { activo = false; };
  }, [codigo, cargar]);

  return { estado, cargar };
}

/**
 * Página privada de una reserva separada sin cuenta: recibe la clave en el fragmento
 * `#clave`, instala la cookie httpOnly, limpia el fragmento de la URL y muestra la reserva.
 */
export function ReservaInvitada({ codigo, direccion, tieneCuentaJugador }: ReservaInvitadaProps) {
  const { estado, cargar } = useAccesoInvitado(codigo);
  if (estado.tipo === "cargando") {
    return (
      <>
        <EncabezadoDeLaReserva titulo="Tu reserva" volver={VOLVER_INICIO} />
        <div className="envoltura-del-sitio pb-16"><CargaDeContenido texto="Cargando tu reserva…" /></div>
      </>
    );
  }
  if (estado.tipo === "sin-acceso") return <TarjetaSinAcceso />;
  if (estado.tipo === "error") {
    return (
      <>
        <EncabezadoDeLaReserva titulo="Tu reserva" volver={VOLVER_INICIO} />
        <div className="envoltura-del-sitio pb-16">
          <p role="alert" className={`${TARJETA} max-w-xl text-sm font-semibold text-error`}>{estado.mensaje}</p>
        </div>
      </>
    );
  }
  return (
    <>
      <ReservaSeparada reserva={estado.reserva} direccion={direccion} volver={VOLVER_INICIO} sinCredito alActualizar={() => void cargar()} />
      {!estado.reserva.soloConsulta && <AvisoDeEnlace codigo={codigo} tieneCuentaJugador={tieneCuentaJugador} />}
    </>
  );
}
