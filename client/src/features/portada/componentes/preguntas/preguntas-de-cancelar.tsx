import type { ClubPublico } from "@/compartido/club/servicios/club";
import { ReglaDeCancelacion } from "../regla-de-cancelacion";
import { Pregunta } from "./pregunta";

/** Cancelar, regla hora por hora, quitar turnos, salida anticipada, medios de devolución, crédito y falla del local. */
export function PreguntasDeCancelar({ cancelacion, pagoConQr = true }: Pick<ClubPublico, "cancelacion"> & { pagoConQr?: boolean }) {
  return (
    <>
      <Pregunta titulo="¿Puedo cancelar mi reserva?">
        <p>Sí, desde «Mis reservas» (o desde el enlace privado si reservaste sin cuenta), antes de que empiece el turno. Si tienes un pago por validar, espera su resultado.</p>
      </Pregunta>
      <Pregunta titulo="¿Cuánto me devuelven?">
        <p>Del adelanto se devuelve según cuánto antes canceles. Si reservaste varios turnos seguidos, se mide hora por hora según el inicio de cada turno:</p>
        <ReglaDeCancelacion cancelacion={cancelacion} />
      </Pregunta>
      <Pregunta titulo="¿Puedo quitar solo los últimos turnos o irme antes?">
        <p>Si reservaste varios turnos, puedes pedir en recepción que quiten los últimos antes de que empiece cada uno: cada turno quitado sigue la regla hora por hora.</p>
        <p>Si tu equipo se va antes sin pedir devolución, recepción cierra la reserva sin devolver dinero, libera los turnos que no empezaron de forma irreversible y el local puede volver a venderlos.</p>
      </Pregunta>
      <Pregunta titulo="¿Cómo me devuelven el dinero?">
        <p>Con cuenta eliges al cancelar: a los medios con que pagaste (lo cobrado en línea con tarjeta o Yape vuelve solo, y lo pagado con crédito vuelve a tu crédito), en recepción (efectivo, Yape o Plin, con tu documento) o como crédito, si la regla lo ofrece.</p>
        <p>
          {pagoConQr
            ? "Si reservaste sin cuenta, vuelve solo al medio en línea con que pagaste (tarjeta o Yape); si pagaste con QR, te devolvemos esa parte en dinero."
            : "Si reservaste sin cuenta, vuelve solo al medio en línea con que pagaste (tarjeta o Yape)."}
        </p>
        <p>Por tu seguridad, lo pagado con tarjeta solo vuelve a esa tarjeta o queda como crédito, y lo pagado con crédito vuelve como crédito: ninguno de los dos se entrega en efectivo.</p>
      </Pregunta>
      <Pregunta titulo="¿En cuánto tiempo?">
        <p>La devolución se hace en un máximo de 15 días hábiles. Cuánto tarda en verse en tu cuenta depende de tu banco.</p>
      </Pregunta>
      <Pregunta titulo="¿El crédito vence?">
        <p>No. Lo usas al pagar el adelanto de otra reserva desde tu cuenta. No se canjea por dinero: si cancelas una reserva pagada con crédito, esa parte vuelve a tu crédito.</p>
      </Pregunta>
      <Pregunta titulo="¿Y si la cancha no se puede usar?">
        <p>Si el local cierra una cancha por una emergencia, te avisamos y eliges entre la devolución del 100 %, otra cancha del mismo tamaño en el mismo horario o un crédito para jugar otro día sin costo. Si una falla corta el partido, se devuelve la parte no jugada.</p>
      </Pregunta>
    </>
  );
}
