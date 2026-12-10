import Link from "next/link";
import type { ApartadoLegal } from "../componentes/documento-legal";
import type { DatosDelLocalPublicos } from "@/compartido/club/servicios/club";
import { QuienPresta } from "../componentes/datos-del-proveedor";

export const VIGENCIA_DE_LOS_TERMINOS = "10 de diciembre de 2026";

const quienPrestaElServicio = (local: DatosDelLocalPublicos | null): ApartadoLegal => ({
  id: "quien",
  titulo: "¿Quién presta el servicio?",
  contenido: (
    <>
      <p>La Previa alquila canchas de fútbol 5 y 7 en Trujillo, La Libertad. <QuienPresta local={local} /></p>
      <p>Al crear tu cuenta o reservar aceptas estos términos. Si no estás de acuerdo con algo, no reserves y escríbenos antes.</p>
    </>
  ),
});

const APARTADOS_FIJOS: ApartadoLegal[] = [
  {
    id: "cuenta",
    titulo: "¿Quién puede tener una cuenta?",
    contenido: (
      <>
        <p>La cuenta de jugador es de la persona que reserva y paga, que debe tener 18 años cumplidos. Tu equipo puede ser de cualquier edad.</p>
        <p>Usa tus propios datos y cuida tu contraseña: lo que se haga con tu cuenta se entiende hecho por ti. Si crees que alguien más la usa, avísanos.</p>
        <p>En tu primer check-in, recepción mira tu documento para validar tu cuenta. Solo lo mira: no lo copia ni lo fotografía.</p>
        <p>En Mis reservas puedes vincular las reservas anteriores que hiciste en recepción sin cuenta. Después de comprobar tu documento, puedes ver el historial y sus comprobantes. Para cambiar una reserva vinculada o consultar por sus devoluciones, acude a recepción.</p>
      </>
    ),
  },
  {
    id: "reservar",
    titulo: "¿Cómo se reserva?",
    contenido: (
      <ul>
        <li>Eliges la fecha, la hora y la cancha. Ves el precio final del turno, con IGV, antes de pagar; no se agregan cargos al final.</li>
        <li>Al reservar, el turno queda separado durante el plazo para pagar que se muestra, o hasta su inicio si llega antes. Si no pagas el adelanto en ese plazo, la reserva vence y el turno se libera; lo que pagaste con tarjeta o Yape vuelve solo a su medio.</li>
        <li>Puedes tener hasta 2 reservas por pagar a la vez.</li>
        <li>Pagas el adelanto que se indica o el total, en hasta 3 partes con tarjeta, Yape o QR, y puedes usar tu crédito. El resto se paga en el local.</li>
        <li>La reserva se confirma cuando el pago se confirma, no antes.</li>
        <li>Un turno que empieza de día y termina de noche se cobra en proporción a cada franja.</li>
      </ul>
    ),
  },
  {
    id: "comprobantes",
    titulo: "¿Qué comprobante puedo pedir?",
    contenido: (
      <>
        <p>Al pagar en línea se propone una boleta a tu nombre con el documento de la cuenta. Puedes elegir una boleta sin documento cuando el importe de esa boleta sea de hasta S/ 700.00. Si supera ese monto o pides una boleta a tu nombre, debe llevar nombres, apellidos y tipo y número de documento.</p>
        <p>También puedes pedir una factura con el RUC y el nombre o razón social antes de pagar. Descarga tus comprobantes desde el detalle de la reserva.</p>
      </>
    ),
  },
  {
    id: "redondeo",
    titulo: "¿Por qué los montos terminan en 0?",
    contenido: (
      <>
        <p>En el Perú ya no circulan monedas de 1 ni de 5 céntimos. Por eso los montos van en múltiplos de 10 céntimos y, cuando una cuenta deja céntimos sueltos, se redondea siempre a tu favor: lo que pagas, hacia abajo; lo que se te devuelve, hacia arriba, sin pasar de lo que pagaste. Por ejemplo, un turno que vale S/ 83.33 cuesta S/ 83.30.</p>
        <p>Con tarjeta, Yape o QR se cobran los céntimos exactos. Si en el local pagas en efectivo un saldo de S/ 29.75, entregas S/ 29.70 y los 5 céntimos quedan a tu favor; tu reserva lo muestra.</p>
      </>
    ),
  },
  {
    id: "cancelar",
    titulo: "¿Puedo cancelar?",
    contenido: (
      <>
        <p>Sí. Lo que se devuelve depende de con cuánta anticipación canceles y está en la <Link href="/legal/cancelaciones">política de cancelaciones y devoluciones</Link>. Cada reserva conserva la regla que regía al crearla.</p>
        <p>Eliges cómo recibirlo: a los medios con que pagaste, todo en recepción o todo como crédito. Lo pagado con tarjeta o Yape en la web vuelve solo a su medio. Lo pagado con QR no se devuelve al QR: se devuelve como crédito o en recepción.</p>
      </>
    ),
  },
  {
    id: "local",
    titulo: "¿Y si el local no puede cumplir?",
    contenido: <p>Si el local no puede darte la cancha (una emergencia, mantenimiento imprevisto o un error), eliges entre la devolución del 100 %, reprogramar sin costo o un crédito. Si el turno se interrumpe a la mitad, se devuelve la parte no jugada.</p>,
  },
  {
    id: "en-la-cancha",
    titulo: "¿Qué se espera en la cancha?",
    contenido: (
      <ul>
        <li>Llega a tu hora: el turno empieza y termina a la hora reservada.</li>
        <li>Haz el check-in en recepción con el código de tu reserva, dentro de la ventana de llegada que ves al reservar.</li>
        <li>Respeta las indicaciones del personal y cuida las instalaciones.</li>
        <li>El material que el local presta (pelota, chalecos) se devuelve al terminar. Si se pierde o se rompe, se cobra el precio por unidad que se muestra antes de reservar, con evidencia y después de que lo aceptes. Nunca se cobra solo a tu tarjeta.</li>
      </ul>
    ),
  },
  {
    id: "responsabilidad",
    titulo: "¿De qué responde cada uno?",
    contenido: <p>El local responde por darte la cancha en buen estado y a la hora reservada. Quien reserva responde por su equipo y por los daños que este cause. Nada de esto limita tus derechos como consumidor (Ley 29571).</p>,
  },
  {
    id: "reclamos",
    titulo: "¿Cómo hago un reclamo?",
    contenido: <p>Puedes registrar un reclamo o una queja en el <Link href="/libro-de-reclamaciones">Libro de Reclamaciones</Link>. Te respondemos en un máximo de 15 días hábiles. Registrar un reclamo no es requisito para acudir a Indecopi.</p>,
  },
  {
    id: "cambios",
    titulo: "¿Pueden cambiar estos términos?",
    contenido: <p>Sí. Publicaremos la nueva versión con su fecha. Los cambios rigen para las reservas nuevas: las que ya hiciste conservan las condiciones con que las hiciste.</p>,
  },
  {
    id: "ley",
    titulo: "¿Qué ley se aplica?",
    contenido: <p>Las leyes del Perú. Cualquier controversia se resuelve ante las autoridades de Trujillo, sin perjuicio de que acudas a Indecopi.</p>,
  },
];

/** Términos y condiciones de uso de la web y de las reservas (marco legal §8 y §9), con los datos del local. */
export const apartadosDeLosTerminos = (local: DatosDelLocalPublicos | null): ApartadoLegal[] => [quienPrestaElServicio(local), ...APARTADOS_FIJOS];

