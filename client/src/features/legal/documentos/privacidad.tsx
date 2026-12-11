import Link from "next/link";
import type { DatosDelLocalPublicos } from "@/compartido/club/servicios/club";
import type { ApartadoLegal } from "../componentes/documento-legal";
import { DatoPendiente } from "../componentes/dato-pendiente";
import { CorreoDeAtencion, QuienPresta } from "../componentes/datos-del-proveedor";

export const VIGENCIA_DE_LA_PRIVACIDAD = "11 de diciembre de 2026";

const responsableDeLosDatos = (local: DatosDelLocalPublicos | null): ApartadoLegal => ({
  id: "responsable",
  titulo: "¿Quién cuida tus datos?",
  contenido: <p>La Previa es responsable de tus datos personales. <QuienPresta local={local} /> Correo de atención: <CorreoDeAtencion local={local} />.</p>,
});

const derechosArco = (local: DatosDelLocalPublicos | null): ApartadoLegal => ({
  id: "derechos",
  titulo: "¿Qué derechos tienes?",
  contenido: (
    <>
      <p>Puedes pedir acceder a tus datos, corregirlos, eliminarlos u oponerte a su uso (derechos ARCO). Escríbenos al correo de atención (<CorreoDeAtencion local={local} />) y te respondemos en los plazos de la ley. Si no estás conforme, puedes acudir a la Autoridad Nacional de Protección de Datos Personales.</p>
      <p>Inscripción del banco de datos de clientes ante la autoridad: <DatoPendiente texto="se precisa antes de publicar la web" />.</p>
    </>
  ),
});

const APARTADOS_ANTES: ApartadoLegal[] = [
  {
    id: "datos",
    titulo: "¿Qué datos pedimos y por qué?",
    contenido: (
      <>
        <p>Si reservas sin cuenta, usamos los datos de contacto para gestionar tu reserva, enviarte el enlace privado y entregarte el comprobante; solo pedimos tu documento cuando pides una boleta a tu nombre o el importe supera S/ 700.00.</p>
        <div className="documento-legal__desliza">
          <table>
            <thead><tr><th scope="col">Dato</th><th scope="col">Para qué</th></tr></thead>
            <tbody>
              <tr><td>Nombres y apellidos</td><td>Saber quién es el titular de la reserva.</td></tr>
              <tr><td>Tipo y número de documento</td><td>Identificar al titular, llenar tus nombres desde tu DNI al registrarte y emitir una boleta a tu nombre cuando corresponda. En reservas sin cuenta solo se pide si eliges boleta identificada o supera S/ 700.00, y se guarda cifrado en ese cobro.</td></tr>
              <tr><td>Validación de tu cuenta</td><td>Saber cuándo y quién de recepción comparó tus datos con tu documento físico. Solo lo miramos: no copiamos ni fotografiamos tu documento.</td></tr>
              <tr><td>Fecha de nacimiento</td><td>Comprobar que el titular tiene 18 años cumplidos.</td></tr>
              <tr><td>Correo y contraseña</td><td>Entrar a tu cuenta o, si reservas sin cuenta, verificar tu correo con un código y enviarte el enlace privado de tu reserva. De la contraseña solo guardamos una huella protegida.</td></tr>
              <tr><td>Celular</td><td>Contactarte sobre tus reservas y, si lo pides, comprobar que puedes recuperar las anteriores.</td></tr>
              <tr><td>Dorsal (opcional)</td><td>Personalizar tu ficha.</td></tr>
              <tr><td>Pagos de tus reservas</td><td>Saber cuánto pagaste, con qué medio y cuándo, y devolverlo si corresponde.</td></tr>
              <tr><td>Número de operación y foto del comprobante de Yape o Plin en recepción</td><td>Comprobar el abono contra los movimientos de la cuenta del local y resolver diferencias.</td></tr>
              <tr><td>RUC, razón social y dirección fiscal (si pides factura)</td><td>Emitir la factura a nombre de la empresa.</td></tr>
            </tbody>
          </table>
        </div>
      </>
    ),
  },
  {
    id: "base",
    titulo: "¿Con qué derecho los usamos?",
    contenido: <p>Con tu consentimiento, que das al crear tu cuenta o al separar una reserva sin cuenta, y porque los necesitamos para darte el servicio que reservas. Al registrarte aceptas recibir los avisos de tus reservas por correo y WhatsApp, y puedes apagar WhatsApp cuando quieras en Mi cuenta. No usamos tus datos para publicidad sin que lo aceptes aparte.</p>,
  },
  {
    id: "reservas-anteriores",
    titulo: "¿Cómo recuperas tus reservas anteriores?",
    contenido: (
      <>
        <p>Si luego creas una cuenta y quieres ver tus reservas anteriores, verificamos la titularidad antes de vincularlas a tu historial.</p>
        <p>En Mis reservas puedes pedir vincular las reservas que hiciste en recepción sin cuenta: comparamos el documento de tu cuenta con el de la ficha anterior y recepción comprueba tu documento físico. Si autorizas un código, lo enviamos solo al contacto confirmado de esa ficha, por WhatsApp o correo, y vence en 10 minutos. Conservamos quién autorizó la vinculación y cuándo.</p>
        <p>Para una reserva hecha en la web sin cuenta, puedes guardarla en Mis reservas desde su enlace privado mientras tienes sesión iniciada: queda en consulta para ver su detalle y comprobantes, conservando al titular original.</p>
      </>
    ),
  },
  {
    id: "compartir",
    titulo: "¿Con quién los compartimos?",
    contenido: (
      <>
        <p>Solo con quienes nos ayudan a darte el servicio y los tratan por nuestro encargo, y con las autoridades que la ley indique. No vendemos tus datos.</p>
        <div className="documento-legal__desliza">
          <table>
            <caption className="sr-only">Quiénes tratan tus datos por encargo</caption>
            <thead><tr><th scope="col">Quién</th><th scope="col">Para qué</th><th scope="col">Dónde guarda los datos</th></tr></thead>
            <tbody>
              <tr><td>Culqi, pasarela de pagos</td><td>Cobrar tus pagos en línea y devolverlos. Recibe tu nombre, correo y celular para validar cada pago.</td><td>En el Perú y en el extranjero, según la <a href="https://culqi.com/static/files/proteccion_de_datos_personales.pdf" target="_blank" rel="noopener noreferrer">política de privacidad de Culqi</a></td></tr>
              <tr><td>APIs Perú, consulta de DNI y RUC</td><td>Buscar tus nombres y apellidos cuando te registras con DNI, y la razón social y la dirección fiscal cuando pides factura con RUC. Recibe solo el número de tu DNI o de tu RUC; no guardamos lo que responde, solo los datos de la factura que confirmas.</td><td><DatoPendiente texto="se confirma con APIs Perú" /></td></tr>
              <tr><td>Amazon Web Services</td><td>Alojar la web y guardar, con cifrado, la base de datos y las fotos de comprobantes de recepción.</td><td>Estados Unidos</td></tr>
              <tr><td>Amazon Simple Email Service</td><td>Enviarte los correos de tu cuenta, tus reservas, los códigos y enlaces privados de reservas sin cuenta, tus reclamos y los códigos de vinculación que pidas.</td><td>Estados Unidos</td></tr>
              <tr><td>WhatsApp (Meta Platforms)</td><td>Enviarte por WhatsApp los avisos de tus reservas (activos al crear tu cuenta; puedes apagarlos cuando quieras en Mi cuenta). Recibe tu nombre, tu celular, la cancha, la fecha y el código de la reserva. Si pides verificar una vinculación, recibe el celular y el código de verificación.</td><td>Fuera del Perú, según los <a href="https://www.whatsapp.com/legal/business-terms" target="_blank" rel="noopener noreferrer">términos de WhatsApp Business</a></td></tr>
              <tr><td>Voice Monkey y Amazon Alexa</td><td>Reproducir los avisos del partido en el altavoz del local. Algunos avisos incluyen tu primer nombre, la cancha y la hora del turno.</td><td><DatoPendiente texto="se confirma con los proveedores" /></td></tr>
            </tbody>
          </table>
        </div>
        <p>Enviamos a SUNAT las boletas, facturas y notas de crédito electrónicas. La boleta a tu nombre incluye tus datos de identificación y la factura incluye los datos fiscales que indicas. Si eliges una boleta sin documento, esta se emite sin tu nombre ni tu documento. La nota de crédito conserva la identificación del comprobante original.</p>
        <p>En los pagos en línea, los datos de tu tarjeta o de Yape van directamente a la pasarela. En recepción, solo el personal autorizado puede consultar la foto del comprobante que entregas para respaldar el pago. Comparte solo la imagen de esa operación.</p>
      </>
    ),
  },
  {
    id: "proteccion",
    titulo: "¿Cómo los protegemos?",
    contenido: <p>Tus datos de identificación y contacto se guardan cifrados, la web funciona con conexión segura y solo el personal que lo necesita puede verlos.</p>,
  },
  {
    id: "conservacion",
    titulo: "¿Cuánto tiempo los guardamos?",
    contenido: (
      <>
        <p>Conservamos los datos de tu cuenta mientras esté activa. Si la eliminas o reservas sin cuenta, guardamos las reservas y los comprobantes por los plazos que exige la ley.</p>
        <p>Las fotos de pagos en recepción se conservan como respaldo de la revisión del abono y para atender observaciones sobre esa operación.</p>
      </>
    ),
  },
];

const APARTADOS_DESPUES: ApartadoLegal[] = [
  {
    id: "menores",
    titulo: "¿Y los menores de edad?",
    contenido: <p>No pedimos datos de menores: tanto la cuenta como las reservas sin cuenta son solo para mayores de 18 años.</p>,
  },
  {
    id: "cookies",
    titulo: "¿Usan cookies?",
    contenido: <p>Solo las necesarias para que la web funcione. Lo explicamos en la <Link href="/legal/cookies">política de cookies</Link>.</p>,
  },
];

/** Política de privacidad de los jugadores (Ley 29733 y su reglamento, DS 016-2024-JUS). */
export const apartadosDeLaPrivacidad = (local: DatosDelLocalPublicos | null): ApartadoLegal[] => [
  responsableDeLosDatos(local),
  ...APARTADOS_ANTES,
  derechosArco(local),
  ...APARTADOS_DESPUES,
];
