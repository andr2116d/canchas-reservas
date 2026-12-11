import Link from "next/link";
import { ENLACE_DE_RESPUESTA, Pregunta } from "./pregunta";

/** La contraseña olvidada y cómo se cuidan los datos de la cuenta. */
export function PreguntasDeTuCuenta() {
  return (
    <>
      <Pregunta titulo="Olvidé mi contraseña">
        <p>Toca «Olvidé mi contraseña» al ingresar y te llega un enlace a tu correo. Sirve una sola vez y vence a los 30 minutos. Si ya no usas ese correo, acércate a recepción con tu documento.</p>
      </Pregunta>
      <Pregunta titulo="¿Puedo pasar a mi cuenta una reserva hecha sin cuenta?">
        <p>Sí. En «Mis reservas» puedes pedir vincular tus reservas anteriores hechas en recepción sin cuenta (comprobando tu documento). Si reservaste en la web sin cuenta, también puedes guardarla en «Mis reservas» desde tu enlace privado para consultarla cuando quieras.</p>
      </Pregunta>
      <Pregunta titulo="¿Cómo cuidan mis datos?">
        <p>Tus datos personales se guardan cifrados, tu contraseña nunca se guarda tal cual y todo viaja por una conexión segura. <Link href="/legal/privacidad" className={ENLACE_DE_RESPUESTA}>Ver la política de privacidad</Link></p>
      </Pregunta>
    </>
  );
}

/** Dónde se reclama, cómo se sigue y en cuánto se responde. */
export function PreguntasDeReclamos() {
  return (
    <>
      <Pregunta titulo="¿Dónde dejo un reclamo o una queja?">
        <p>En nuestro <Link href="/libro-de-reclamaciones" className={ENLACE_DE_RESPUESTA}>Libro de Reclamaciones</Link>, sin cuenta. Al enviarlo recibes el número de la hoja y un código para seguirla.</p>
      </Pregunta>
      <Pregunta titulo="¿En cuánto tiempo me responden?">
        <p>En un máximo de 15 días hábiles. Ves en qué va con el número y el código en el <Link href="/libro-de-reclamaciones/seguimiento" className={ENLACE_DE_RESPUESTA}>seguimiento</Link>. Reclamar aquí no es requisito para ir a Indecopi.</p>
      </Pregunta>
    </>
  );
}
