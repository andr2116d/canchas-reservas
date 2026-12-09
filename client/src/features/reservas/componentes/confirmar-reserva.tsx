"use client";

import Link from "next/link";
import type { TurnoElegido } from "@/compartido/sesion/turno-elegido";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { BOTON_PRINCIPAL, TARJETA } from "@/compartido/ui/estilos";
import { useResumenDeReserva } from "../hooks/use-resumen-de-reserva";
import { useSepararTurno } from "../hooks/use-separar-turno";
import type { ResumenDeReserva } from "../servicios/reservas";
import { FichaDelPartido } from "@/compartido/reservas/ficha-del-partido";
import { RUTA_DE_RESERVAR } from "@/compartido/sitio/rutas-del-sitio";
import { ventanaDeCheckIn } from "../utilidades/textos-de-la-reserva";
import { AntesDeLlegar } from "./antes-de-llegar";
import { MaterialDelLocal } from "./material-del-local";
import { PlazosDeCancelacion } from "./plazos-de-cancelacion";
import { TotalDeLaReserva } from "./total-de-la-reserva";

/** Del local, lo que se dice antes de separar: la ventana de llegada vigente y la dirección. */
export interface LocalParaConfirmar {
  llegada: { minutosAntes: number; minutosDespues: number };
  direccion: string | null;
}

/** Cuando el turno ya no se puede separar: por qué y cómo elegir otro. */
export function TurnoNoDisponible({ mensaje }: { mensaje: string }) {
  return (
    <section role="alert" className={`${TARJETA} flex max-w-xl flex-col items-start gap-4`}>
      <h2 className="font-titular text-3xl font-black text-cancha">Este turno no se puede separar</h2>
      <p>{mensaje}</p>
      <Link href={RUTA_DE_RESERVAR} className={BOTON_PRINCIPAL}>Elegir otro turno</Link>
    </section>
  );
}

interface ResumenProps {
  turno: TurnoElegido;
  resumen: ResumenDeReserva;
  local: LocalParaConfirmar;
  recargar: () => Promise<unknown>;
}

function Resumen({ turno, resumen, local, recargar }: ResumenProps) {
  const { pedidos, alternar, separar, enviando, aviso } = useSepararTurno(turno, resumen, recargar);
  return (
    <div className="confirmar-reserva confirmar-reserva--pase">
      <div className="confirmar-reserva__principal">
        <section aria-label="Tu turno" className="tarjeta-de-la-ficha">
          <FichaDelPartido tipo={resumen.cancha.tipo} fecha={resumen.fecha} desde={resumen.desde} hasta={resumen.hasta} cancha={resumen.cancha} />
        </section>
        <PlazosDeCancelacion plazos={resumen.plazos} adelanto={resumen.adelanto} nota="La regla queda guardada con tu reserva: un cambio posterior no la afecta. Si no te presentas, no se devuelve lo pagado." />
      </div>
      <div className="confirmar-reserva__lateral">
        <MaterialDelLocal adicionales={resumen.adicionales} pedidos={pedidos} alternar={alternar} />
        <AntesDeLlegar checkIn={ventanaDeCheckIn(resumen.desde, local.llegada)} direccion={local.direccion} />
        <TotalDeLaReserva resumen={resumen} enviando={enviando} aviso={aviso} separar={() => void separar()} />
      </div>
    </div>
  );
}

/** Revisión del turno elegido antes de separarlo: la ficha, la regla en soles, el material y la llegada. */
export function ConfirmarReserva({ turno, local }: { turno: TurnoElegido; local: LocalParaConfirmar }) {
  const { estado, recargar } = useResumenDeReserva(turno);
  if (estado.tipo === "cargando") return <CargaDeContenido texto="Cargando tu turno…" />;
  if (estado.tipo !== "listo") return <TurnoNoDisponible mensaje={estado.mensaje} />;
  return <Resumen turno={turno} resumen={estado.resumen} local={local} recargar={recargar} />;
}
