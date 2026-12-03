"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { BOTON_PRINCIPAL } from "@/compartido/ui/estilos";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { PaginacionConEnlaces } from "@/compartido/ui/paginacion-con-enlaces";
import { useMisReservas } from "../hooks/use-mis-reservas";
import type { MisReservas as Reservas, ReservaEnMiLista } from "../servicios/reservas";
import { CreditoDisponible } from "./credito-disponible";
import { TarjetaDeMiReserva } from "./tarjeta-de-mi-reserva";
import { RUTA_DE_RESERVAR } from "@/compartido/sitio/rutas-del-sitio";

const RUTA = "/inicio/mis-reservas";
const enlaceA = (pagina: number) => (pagina <= 1 ? RUTA : `${RUTA}?pagina=${pagina}`);

function Seccion({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="font-titular text-3xl font-black text-cancha">{titulo}</h2>
      {children}
    </section>
  );
}

function Lista({ reservas, porJugar }: { reservas: ReservaEnMiLista[]; porJugar: boolean }) {
  return (
    <ul className="lista-de-mis-reservas">
      {reservas.map((reserva) => (
        <li key={reserva.codigo}>
          <TarjetaDeMiReserva reserva={reserva} porJugar={porJugar} />
        </li>
      ))}
    </ul>
  );
}

function SinReservas() {
  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl border border-white/80 bg-papel/90 p-6 shadow-sm">
      <p className="font-titular text-3xl font-black text-cancha">Aún no tienes reservas</p>
      <p className="text-grava">Elige un turno libre en el mapa y sepáralo en un minuto.</p>
      <Link href={RUTA_DE_RESERVAR} className={BOTON_PRINCIPAL}>Ver turnos libres</Link>
    </div>
  );
}

function Contenido({ reservas }: { reservas: Reservas }) {
  const { proximas, historial } = reservas;
  if (proximas.length === 0 && historial.total === 0) return <SinReservas />;
  const paginas = Math.ceil(historial.total / historial.porPagina);
  return (
    <>
      <Seccion id="titulo-proximas" titulo="Próximas">
        {proximas.length > 0 ? (
          <Lista reservas={proximas} porJugar />
        ) : (
          <p className="text-grava">
            No tienes turnos por jugar. <Link href={RUTA_DE_RESERVAR} className="font-bold text-botella underline underline-offset-4">Reservar un turno</Link>
          </p>
        )}
      </Seccion>
      {historial.total > 0 && (
        <Seccion id="titulo-historial" titulo="Historial">
          <Lista reservas={historial.reservas} porJugar={false} />
          <PaginacionConEnlaces pagina={historial.pagina} paginas={paginas} enlaceA={enlaceA} etiqueta="Páginas del historial" />
        </Seccion>
      )}
    </>
  );
}

/** Las reservas de la persona: por jugar y su historial, al día sin recargar. */
export function MisReservas({ pagina }: { pagina: number }) {
  const { misReservas, error } = useMisReservas(pagina);
  if (!misReservas && error) return <p role="alert" className="rounded-lg bg-error-fondo px-4 py-3 text-sm text-error">{error}</p>;
  if (!misReservas) return <CargaDeContenido texto="Cargando tus reservas…" />;
  return (
    // Empieza bajo la franja del encabezado: aquí lo primero es un título, no una tarjeta.
    <div className="mt-8 flex flex-col gap-8">
      <CreditoDisponible />
      <Contenido reservas={misReservas} />
    </div>
  );
}
