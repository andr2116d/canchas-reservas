import Link from "next/link";
import { BOTON_PRINCIPAL, TARJETA } from "@/compartido/ui/estilos";

interface SinTurnoElegidoProps {
  explicacion: string;
  /** Adónde ir a elegirlo; se omite si la página ya ofrece volver al lugar donde se elige. */
  enlace?: { destino: string; texto: string };
}

/** Cuando se llega a reservar sin un turno en la dirección: no es un error, falta elegirlo. */
export function SinTurnoElegido({ explicacion, enlace }: SinTurnoElegidoProps) {
  return (
    <section aria-labelledby="sin-turno-elegido" className={`${TARJETA} flex max-w-xl flex-col items-start gap-4`}>
      <h2 id="sin-turno-elegido" className="font-titular text-3xl font-black text-cancha">Primero elige un turno</h2>
      <p>{explicacion}</p>
      {enlace && <Link href={enlace.destino} className={BOTON_PRINCIPAL}>{enlace.texto}</Link>}
    </section>
  );
}
