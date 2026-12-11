import type { Hecho, ReservaDelHecho, TipoDeHecho } from './hecho';
import type { NombreDePlantilla } from './plantillas-de-whatsapp';

export interface CorreoRedactado {
  asunto: string;
  parrafos: string[];
  enlace: { texto: string; url: string };
}

export interface WhatsappRedactado {
  plantilla: NombreDePlantilla;
  parametros: string[];
  /** El final de la dirección del botón: la página de la web que abre. */
  ruta: string;
}

type Redaccion = {
  correo: CorreoRedactado | null;
  whatsapp: WhatsappRedactado;
};

const LIMA = 'America/Lima';
const dia = (momento: Date) =>
  new Intl.DateTimeFormat('es-PE', {
    timeZone: LIMA,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
    .format(momento)
    .replace(',', '');
const hora = (momento: Date) =>
  new Intl.DateTimeFormat('es-PE', {
    timeZone: LIMA,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(momento);

/** Lo que usa cada redacción de una reserva, ya escrito como se lee. */
interface Contexto {
  nombre: string;
  codigo: string;
  cancha: string;
  canchaSola: string;
  cuando: string;
  hora: string;
  vence: string;
  ruta: string;
  correo: (
    asunto: string,
    parrafos: string[],
    texto?: string,
  ) => CorreoRedactado;
}

const NOVEDAD: Partial<Record<TipoDeHecho, string>> = {
  RESERVA_VENCIDA: 'venció sin pagarse y el turno quedó libre',
  RESERVA_CANCELADA: 'la cancelamos',
  CANCELACION_PROPIA: 'la cancelaste',
  DEVOLUCION_REGISTRADA: 'registramos tu devolución',
  CREDITO_HABILITADO: 'habilitamos tu crédito para otra reserva',
  RESERVA_REUBICADA: 'cambiamos tu cancha',
  RESERVA_AUSENTE: 'la marcamos como ausente',
};

const recordatorio =
  (pronto: string) =>
  (c: Contexto): Redaccion => ({
    correo: c.correo(`Te esperamos ${pronto}: ${c.canchaSola}, ${c.hora}`, [
      `Te esperamos ${pronto} en ${c.cancha}, a las ${c.hora}. Tu código de reserva es ${c.codigo}.`,
    ]),
    whatsapp: {
      plantilla: 'RECORDATORIO',
      parametros: [c.nombre, c.codigo, c.cancha, c.cuando],
      ruta: c.ruta,
    },
  });

const REDACCIONES: Partial<Record<TipoDeHecho, (c: Contexto) => Redaccion>> = {
  TURNO_SEPARADO: (c) => ({
    correo: c.correo(
      `Separaste ${c.cancha} · paga antes de las ${c.vence}`,
      [
        `Separaste ${c.cancha} el ${c.cuando}.`,
        `Paga el adelanto antes de las ${c.vence} para confirmar tu reserva ${c.codigo}; si no, el turno se libera solo.`,
      ],
      'Pagar mi reserva',
    ),
    whatsapp: {
      plantilla: 'TURNO_SEPARADO',
      parametros: [c.nombre, c.cancha, c.cuando, c.vence],
      ruta: c.ruta,
    },
  }),
  PLAZO_POR_VENCER: (c) => ({
    correo: c.correo(
      `Tu turno se libera a las ${c.vence}`,
      [
        `Tu turno en ${c.cancha} del ${c.cuando} se libera a las ${c.vence} si no pagas el adelanto.`,
      ],
      'Pagar mi reserva',
    ),
    whatsapp: {
      plantilla: 'PLAZO_POR_VENCER',
      parametros: [c.nombre, c.cancha, c.cuando, c.vence],
      ruta: c.ruta,
    },
  }),
  RESERVA_CONFIRMADA: (c) => ({
    correo: c.correo(`Tu reserva ${c.codigo} está confirmada`, [
      `Tu reserva ${c.codigo} está confirmada: ${c.cancha} el ${c.cuando}.`,
      'Tu comprobante electrónico y la regla de cancelación están en el detalle de la reserva.',
    ]),
    whatsapp: {
      plantilla: 'RESERVA_CONFIRMADA',
      parametros: [c.nombre, c.codigo, c.cancha, c.cuando],
      ruta: c.ruta,
    },
  }),
  RECORDATORIO_DIA: recordatorio('mañana'),
  RECORDATORIO_HORAS: recordatorio('en unas 2 horas'),
  CHECK_IN: (c) => ({
    correo: c.correo(`Ya puedes hacer check-in: ${c.canchaSola}, ${c.hora}`, [
      `Ya puedes hacer check-in para tu turno de las ${c.hora} en ${c.cancha}. Acércate a recepción con tu código ${c.codigo}.`,
    ]),
    whatsapp: {
      plantilla: 'CHECK_IN',
      parametros: [c.nombre, c.codigo, c.cancha, c.hora],
      ruta: c.ruta,
    },
  }),
  RESERVA_AFECTADA_POR_EMERGENCIA: (c) => ({
    correo: c.correo(`Tu reserva ${c.codigo} fue afectada por una emergencia`, [
      `Tuvimos una emergencia en ${c.cancha} que afecta tu reserva ${c.codigo} del ${c.cuando}.`,
      'Puedes elegir entre devolución del 100 %, reprogramación sin costo o crédito para otra reserva.',
      'Nos pondremos en contacto contigo o puedes revisar el detalle de tu reserva.',
    ]),
    whatsapp: {
      plantilla: 'NOVEDAD_DE_RESERVA',
      parametros: [
        c.nombre,
        c.codigo,
        'fue afectada por una emergencia en la cancha; puedes elegir devolución del 100 %, reprogramación sin costo o crédito',
      ],
      ruta: c.ruta,
    },
  }),
};

function novedad(tipo: TipoDeHecho, c: Contexto): Redaccion {
  const texto = NOVEDAD[tipo] ?? 'tiene cambios';
  return {
    correo: c.correo(`Novedad en tu reserva ${c.codigo}`, [
      `Hay una novedad en tu reserva ${c.codigo} (${c.cancha}, ${c.cuando}): ${texto}.`,
      'Revisa el detalle en tu reserva.',
    ]),
    whatsapp: {
      plantilla: 'NOVEDAD_DE_RESERVA',
      parametros: [c.nombre, c.codigo, texto],
      ruta: c.ruta,
    },
  };
}

function contexto(
  hecho: Hecho,
  reserva: ReservaDelHecho,
  urlPublica: string,
): Contexto {
  const ruta = `inicio/mis-reservas/${reserva.codigo}`;
  return {
    nombre: hecho.nombre,
    codigo: reserva.codigo,
    cancha: `la ${reserva.cancha}`,
    canchaSola: reserva.cancha,
    cuando: `${dia(reserva.inicio)} a las ${hora(reserva.inicio)}`,
    hora: hora(reserva.inicio),
    vence: hora(reserva.venceEn ?? reserva.inicio),
    ruta,
    correo: (asunto, parrafos, texto = 'Ver mi reserva') => ({
      asunto,
      parrafos,
      enlace: { texto, url: `${urlPublica}/${ruta}` },
    }),
  };
}

/**
 * Lo que se le dice al jugador por correo y por WhatsApp. Lo de fondo (montos, desgloses) no se
 * repite: el mensaje avisa y lleva a la reserva en la web. El reclamo ya tiene su propio correo.
 */
export function redactar(hecho: Hecho, urlPublica: string): Redaccion {
  if (!hecho.reserva)
    return {
      correo: null,
      whatsapp: {
        plantilla: 'RECLAMO_RESPONDIDO',
        parametros: [hecho.nombre, hecho.detalle ?? ''],
        ruta: 'inicio/reclamos',
      },
    };
  const c = contexto(hecho, hecho.reserva, urlPublica);
  return REDACCIONES[hecho.tipo]?.(c) ?? novedad(hecho.tipo, c);
}
