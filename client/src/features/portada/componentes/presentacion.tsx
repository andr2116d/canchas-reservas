import Image from "next/image";
import type { ReactNode } from "react";
import foto from "../../../../public/imagenes/futbol-de-barrio.webp";

/** La foto del partido con el mensaje del club y, al lado, el panel para armar el partido. */
export function Presentacion({ panel }: { panel: ReactNode }) {
  return (
    <section aria-labelledby="presentacion-titulo" className="presentacion-del-club">
      <Image src={foto} alt="Un partido de fútbol 5 de noche, bajo los reflectores de una cancha de barrio." fill priority sizes="100vw" placeholder="blur" className="presentacion-del-club__foto" />
      <div className="envoltura-del-sitio presentacion-del-club__contenido">
        <div className="flex max-w-2xl flex-col gap-5">
          <p className="antetitulo-de-la-portada antetitulo-de-la-portada--sobre-foto">Fútbol 5 y 7 · Trujillo</p>
          <h1 id="presentacion-titulo" className="font-titular text-[clamp(3.4rem,7.4vw,6.25rem)] leading-[0.9] font-black text-balance text-papel">Nos vemos en la cancha.</h1>
          <p className="max-w-[32rem] text-lg text-pretty text-tiza/90">Mira al momento qué canchas quedan libres, elige la tuya y sepárala con un adelanto. El precio que ves es el que pagas.</p>
        </div>
        {/* Arriba, para que el panel crezca hacia abajo sin mover lo que ya se ve. */}
        <div className="self-start">{panel}</div>
      </div>
    </section>
  );
}
