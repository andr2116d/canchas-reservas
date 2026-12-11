import Link from "next/link";
import type { DatosDelLocalPublicos } from "@/compartido/club/servicios/club";
import type { ApartadoLegal } from "../componentes/documento-legal";
import { QuienPresta } from "../componentes/datos-del-proveedor";

export const VIGENCIA_DE_LOS_TERMINOS = "11 de diciembre de 2026";

const quienPrestaElServicio = (local: DatosDelLocalPublicos | null): ApartadoLegal => ({
  id: "quien",
  titulo: "¿Quién presta el servicio?",
  contenido: (
    <>
      <p>La Previa alquila canchas de fútbol 5 y 7 en Trujillo, La Libertad. <QuienPresta local={local} /></p>
      <p>Al crear tu cuenta o separar una reserva (con cuenta o sin cuenta) aceptas estos términos. Si no estás de acuerdo con algo, no reserves y escríbenos antes.</p>
    </>
  ),
});

const comoSeReserva = (turnosPorReserva: number, pagoConQr: boolean): ApartadoLegal => ({
  id: "reservar",
  titulo: "¿Cómo se reserva?",
  contenido: (
    <ul>
      <li>Eliges la fecha, la hora, la cancha y uno o varios turnos seguidos en la misma cancha: en la web puedes juntar {turnosPorReserva === 1 ? "1 turno" : `hasta ${turnosPorReserva} turnos seguidos`} por reserva (recepción puede reservar más, hasta el cierre del día).</li>
      <li>Ves el precio final de cada turno y el total, con IGV, antes de pagar; no se agregan cargos al final. Un turno que empieza de día y termina de noche se cobra en proporción a cada franja.</li>
      <li>Al reservar, el turno queda separado durante el plazo para pagar que se muestra, o hasta su inicio si llega antes. Si no pagas el adelanto en ese plazo, la reserva vence y los turnos se liberan; lo que pagaste con tarjeta o Yape vuelve solo a su medio.</li>
      <li>Puedes tener hasta 2 reservas por pagar a la vez y hasta {turnosPorReserva} {turnosPorReserva === 1 ? "turno" : "turnos"} sin pagar en total entre ellas. Las reservas ya pagadas o vencidas no cuentan.</li>
      <li>
        Pagas el adelanto sobre el total (repartido entre cada turno en proporción a su precio) o el total completo,{" "}
        {pagoConQr
          ? "en hasta 3 partes con tarjeta, Yape o QR"
          : "en hasta 2 partes con tarjeta o Yape (pronto también con QR)"}; con cuenta también puedes usar tu crédito. El resto se paga en el local.
      </li>
      <li>La reserva se confirma cuando el pago se confirma, no antes.</li>
    </ul>
  ),
});

const APARTADOS_CUENTA: ApartadoLegal = {
  id: "cuenta",
  titulo: "¿Quién puede reservar y tener una cuenta?",
  contenido: (
    <>
      <p>Puedes reservar y pagar sin crear una cuenta o con tu propia cuenta. En ambos casos, quien reserva y paga es el titular y debe tener 18 años cumplidos; tu equipo puede ser de cualquier edad.</p>
      <p>Si creas una cuenta, usa un correo personal (no del dominio corporativo del local), escribe tus propios datos y cuida tu contraseña: lo que se haga con tu cuenta se entiende hecho por ti. En tu primer check-in, recepción mira tu documento para validar tu cuenta; solo lo mira, no lo copia ni lo fotografía.</p>
      <p>Si reservas sin cuenta, verificas tu correo personal con un código de 6 dígitos y recibes un enlace privado para pagar, ver tus comprobantes y cancelar. Si luego creas una cuenta, puedes guardar esa reserva en Mis reservas para consultarla, sin transferir la titularidad.</p>
      <p>En Mis reservas también puedes vincular las reservas anteriores que hiciste en recepción sin cuenta. Después de comprobar tu documento, ves su historial y comprobantes; para modificarlas o consultar devoluciones, acude a recepción.</p>
    </>
  ),
};

const apartadoDeRedondeo = (pagoConQr: boolean): ApartadoLegal => ({
  id: "redondeo",
  titulo: "¿Por qué los montos terminan en 0?",
  contenido: (
    <>
      <p>En el Perú ya no circulan monedas de 1 ni de 5 céntimos. Por eso los montos calculados van en múltiplos de 10 céntimos y, cuando una cuenta deja céntimos sueltos, se redondea siempre a tu favor: lo que pagas, hacia abajo; lo que se te devuelve, hacia arriba, sin pasar de lo que pagaste.</p>
      <p className="documento-legal__ejemplo"><strong>Ejemplo:</strong> un turno que vale S/ 83.33 cuesta S/ 83.30. {pagoConQr ? "Con tarjeta, Yape o QR" : "Con tarjeta o Yape"} se cobran los céntimos exactos; si en el local pagas en efectivo un saldo de S/ 29.75, entregas S/ 29.70 y los 5 céntimos quedan a tu favor.</p>
    </>
  ),
});

const apartadoDeCancelar = (pagoConQr: boolean): ApartadoLegal => ({
  id: "cancelar",
  titulo: "¿Puedo cancelar o quitar turnos?",
  contenido: (
    <>
      <p>Sí. Puedes cancelar la reserva entera antes de que empiece. En reservas de varios turnos seguidos, la anticipación se mide hora por hora según el inicio de cada turno, tal como explica la <Link href="/legal/cancelaciones">política de cancelaciones y devoluciones</Link>. Cada reserva conserva la regla vigente al crearla.</p>
      <p>
        Con cuenta eliges cómo recibir lo devuelto: a los medios con que pagaste, todo en recepción o todo como crédito. Lo pagado con tarjeta o Yape en la web vuelve solo a su medio. Por seguridad, lo pagado con tarjeta nunca se entrega en efectivo y lo pagado con crédito vuelve a tu crédito: si algo de eso se devuelve, no se ofrece todo en recepción.
        {pagoConQr ? " Lo pagado con QR no se devuelve al QR: se devuelve como crédito o en recepción." : ""}
      </p>
      <p>
        Si reservaste sin cuenta, cancelas desde tu enlace privado y la devolución va solo al medio en línea con que pagaste (no se ofrece crédito ni entrega en recepción
        {pagoConQr ? "; si pagaste con QR que la pasarela no puede revertir, te devolvemos ese monto en dinero" : ""}).
      </p>
      <p>Si reservaste varios turnos seguidos y quieres jugar menos horas, puedes pedir en recepción que quiten los últimos turnos antes de que empiece cada uno, aplicando la regla hora por hora.</p>
    </>
  ),
});

const APARTADO_COMPROBANTES: ApartadoLegal = {
  id: "comprobantes",
  titulo: "¿Qué comprobante puedo pedir?",
  contenido: (
    <>
      <p>Si reservas con cuenta, al pagar en línea se propone una boleta a tu nombre con el documento de la cuenta y puedes elegir una boleta sin documento hasta S/ 700.00 por boleta. Si reservas sin cuenta, se propone una boleta sin documento hasta ese mismo importe.</p>
      <p>Si pides una boleta a tu nombre o el importe supera S/ 700.00, debes indicar nombres, apellidos y tipo y número de documento. Con cuenta o sin cuenta también puedes pedir factura con RUC y nombre o razón social antes de pagar, y descargar tus comprobantes desde el detalle de tu reserva.</p>
      <p>En el local, cada cobro tiene su propio comprobante. Por ejemplo, si adelantas S/ 40.00 en línea y pagas S/ 40.00 al llegar, recibes un comprobante por cada cobro. Pide la impresión en recepción o descarga el comprobante desde el detalle de tu reserva cuando tengas acceso a ella. Si pagas con Yape o Plin en recepción, muestra el número de operación y entrega una foto del comprobante para verificar el abono en la cuenta del local.</p>
    </>
  ),
};

const APARTADOS_DESPUES: ApartadoLegal[] = [
  {
    id: "local",
    titulo: "¿Y si el local no puede cumplir?",
    contenido: <p>Si el local no puede darte la cancha (una emergencia, mantenimiento imprevisto o un error), te avisamos y eliges entre la devolución del 100 % de lo pagado, otra cancha del mismo tamaño en el mismo horario si hay una libre, o un crédito por todo lo pagado para jugar otro día sin costo. Si la falla corta un partido ya empezado, se devuelve en proporción la parte no jugada, a los medios con que pagaste o como crédito.</p>,
  },
  {
    id: "en-la-cancha",
    titulo: "¿Qué se espera en la cancha?",
    contenido: (
      <ul>
        <li>Llega a tu hora: el turno empieza y termina a la hora reservada.</li>
        <li>Haz el check-in en recepción con el código de tu reserva, dentro de la ventana de llegada que ves al reservar. En reservas de varios turnos seguidos, la ventana abre antes del primer turno y la tolerancia llega hasta después del inicio del último turno; las horas que ya pasaron se cobran igual.</li>
        <li>Si quieren seguir jugando en la misma cancha, pidan a recepción el siguiente turno. Debe estar libre, empezar justo al terminar la reserva y ser del mismo día. Si ya empezó, pueden agregarlo hasta la tolerancia de llegada vigente. Se paga completo a la tarifa informada y se conserva su hora de fin. La ampliación se confirma al registrar el pago en recepción.</li>
        <li>Si tu equipo se retira antes de terminar sus turnos sin pedir quitar horas ni devolución, recepción cierra la reserva con la hora real: no se devuelve dinero, los turnos que aún no empiezan se liberan de forma irreversible y el local puede volver a venderlos a otros clientes.</li>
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
export const apartadosDeLosTerminos = (local: DatosDelLocalPublicos | null, turnosPorReserva = 4, pagoConQr = true): ApartadoLegal[] => [
  quienPrestaElServicio(local),
  APARTADOS_CUENTA,
  comoSeReserva(turnosPorReserva, pagoConQr),
  APARTADO_COMPROBANTES,
  apartadoDeRedondeo(pagoConQr),
  apartadoDeCancelar(pagoConQr),
  ...APARTADOS_DESPUES,
];
