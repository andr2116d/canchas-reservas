import Link from "next/link";
import type { ReactNode } from "react";
import { EnlaceDePaginaCompleta } from "@/compartido/sitio/enlace-de-pagina-completa";
import { RUTA_DE_RESERVAR } from "@/compartido/sitio/rutas-del-sitio";

const ENLACE = "font-semibold text-botella underline decoration-botella/30 underline-offset-4 hover:decoration-botella";

function Caso({ que, children }: { que: string; children: ReactNode }) {
  return (
    <div className="caso-de-contacto">
      <dt>{que}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** Para qué sirve cada canal: la cuenta en la web, la recepción del local o el Libro de Reclamaciones. */
export function AQuienAcudir() {
  return (
    <section aria-labelledby="a-quien-acudir-titulo" className="tarjeta-del-sitio flex flex-col gap-5">
      <h2 id="a-quien-acudir-titulo" className="font-titular text-3xl leading-none font-black text-tinta">A quién acudir según el caso</h2>
      <dl className="casos-de-contacto">
        <Caso que="Reservar, pagar o cancelar">
          Desde la web, a cualquier hora: <Link href={RUTA_DE_RESERVAR} className={ENLACE}>reservar</Link> o, con tu cuenta, <EnlaceDePaginaCompleta href="/inicio/mis-reservas" className={ENLACE}>Mis reservas</EnlaceDePaginaCompleta>.
        </Caso>
        <Caso que="El día del partido">En recepción: el check-in, el saldo que quede y el material que pediste.</Caso>
        <Caso que="Una devolución en el local">En recepción, con tu documento: en efectivo, Yape o Plin.</Caso>
        <Caso que="Olvidaste tu contraseña">
          Desde <EnlaceDePaginaCompleta href="/recuperar-contrasena" className={ENLACE}>Olvidé mi contraseña</EnlaceDePaginaCompleta>. Si ya no usas ese correo, en recepción con tu documento.
        </Caso>
        <Caso que="Un reclamo o una queja">
          En el <Link href="/libro-de-reclamaciones" className={ENLACE}>Libro de Reclamaciones</Link>, sin cuenta. Te respondemos en un máximo de 15 días hábiles y lo sigues con su número y código.
        </Caso>
      </dl>
    </section>
  );
}
