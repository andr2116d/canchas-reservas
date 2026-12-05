import Image from "next/image";
import { Suspense, type ReactNode } from "react";
import foto from "../../../../public/imagenes/futbol-de-barrio.webp";
import { DatosDeHoyCargados } from "./datos-de-hoy";

/**
 * La foto del partido con el mensaje del club, dónde está y a qué hora abre hoy; al lado, el panel
 * para armar el partido. El texto se centra a la altura del panel.
 */
export function Presentacion({ panel }: { panel: ReactNode }) {
  return (
    <section aria-labelledby="presentacion-titulo" className="presentacion-del-club">
      <Image src={foto} alt="Un partido de fútbol 5 de noche, bajo los reflectores de una cancha de barrio." fill priority sizes="100vw" placeholder="blur" className="presentacion-del-club__foto" />
      <div className="envoltura-del-sitio presentacion-del-club__contenido">
        <div className="flex max-w-2xl flex-col gap-6 lg:self-center">
          <h1 id="presentacion-titulo" className="font-titular text-[clamp(3.4rem,7.4vw,6.25rem)] leading-[0.9] font-black text-balance text-papel">Nos vemos en la cancha.</h1>
          <p className="max-w-[30rem] text-lg text-pretty text-tiza/90">Canchas de fútbol 5 y 7 en Trujillo. Mira al momento cuáles quedan libres, elige la tuya y sepárala con un adelanto.</p>
          {/* Reserva su alto mientras llega, para que el texto no salte al cargar. */}
          <Suspense fallback={<div className="h-[4.25rem]" />}>
            <DatosDeHoyCargados />
          </Suspense>
        </div>
        {/* Arriba, para que el panel crezca hacia abajo sin mover lo que ya se ve. */}
        <div className="self-start">{panel}</div>
      </div>
    </section>
  );
}
