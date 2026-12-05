import type { ClubPublico } from "@/compartido/club/servicios/club";
import { ReglaDeCancelacion } from "../regla-de-cancelacion";
import { Pregunta } from "./pregunta";

/** Cancelar, cuánto se devuelve, cómo y en cuánto tiempo, el crédito y lo que pasa si falla el local. */
export function PreguntasDeCancelar({ cancelacion }: Pick<ClubPublico, "cancelacion">) {
  return (
    <>
      <Pregunta titulo="¿Puedo cancelar mi reserva?">
        <p>Sí, desde el detalle de tu reserva, hasta que empiece el turno. Si tienes un pago por validar, espera su resultado.</p>
      </Pregunta>
      <Pregunta titulo="¿Cuánto me devuelven?">
        <p>Del adelanto se devuelve según cuánto antes canceles:</p>
        <ReglaDeCancelacion cancelacion={cancelacion} />
      </Pregunta>
      <Pregunta titulo="¿Cómo me devuelven el dinero?">
        <p>Eliges al cancelar: a los medios con que pagaste (lo cobrado en línea con tarjeta o Yape vuelve solo), en recepción (efectivo, Yape o Plin, con tu documento) o como crédito, si la regla lo ofrece.</p>
        <p>Por tu seguridad, lo pagado con tarjeta solo vuelve a esa tarjeta o se entrega en persona.</p>
      </Pregunta>
      <Pregunta titulo="¿En cuánto tiempo?">
        <p>La devolución se hace en un máximo de 15 días hábiles. Cuánto tarda en verse en tu cuenta depende de tu banco.</p>
      </Pregunta>
      <Pregunta titulo="¿El crédito vence?">
        <p>No. Lo usas al pagar el adelanto de otra reserva.</p>
      </Pregunta>
      <Pregunta titulo="¿Y si la cancha no se puede usar?">
        <p>Si el local cierra una cancha por una emergencia, eliges entre la devolución del 100 %, reprogramar sin costo o un crédito.</p>
      </Pregunta>
    </>
  );
}
