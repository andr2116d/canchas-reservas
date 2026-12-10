import Image from "next/image";
import foto from "../../../public/imagenes/futbol-de-barrio.webp";

/** La misma foto de cancha que acompaña la página principal y la entrada a reservas. */
export function FondoDelPartido({ descripcion = "" }: { descripcion?: string }) {
  return (
    <div className="fondo-del-partido">
      <Image src={foto} alt={descripcion} fill priority sizes="100vw" placeholder="blur" className="fondo-del-partido__foto" />
    </div>
  );
}
