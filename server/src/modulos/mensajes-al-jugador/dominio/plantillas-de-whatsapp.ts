/**
 * Las plantillas de WhatsApp de La Previa, de utilidad: fuera de las 24 horas de una conversación
 * Meta solo deja enviar plantillas aprobadas. Cada una lleva un botón a la reserva en la web.
 */
export interface PlantillaDeWhatsapp {
  nombre: string;
  cuerpo: string;
  /** Un ejemplo por parámetro, que Meta pide para revisarla. */
  ejemplo: string[];
  /** El texto del botón que abre la web (hasta 25 caracteres). */
  boton: string;
}

export const PLANTILLAS = {
  TURNO_SEPARADO: {
    nombre: 'laprevia_turno_separado',
    cuerpo:
      'Hola {{1}}, separaste {{2}} el {{3}}. Paga el adelanto antes de las {{4}} para confirmar tu reserva; si no, el turno se libera solo.',
    ejemplo: [
      'Ana',
      'la Cancha 1',
      'sábado 5 de diciembre a las 19:00',
      '18:45',
    ],
    boton: 'Pagar mi reserva',
  },
  PLAZO_POR_VENCER: {
    nombre: 'laprevia_plazo_por_vencer',
    cuerpo:
      'Hola {{1}}, tu turno en {{2}} del {{3}} se libera a las {{4}} si no pagas el adelanto.',
    ejemplo: [
      'Ana',
      'la Cancha 1',
      'sábado 5 de diciembre a las 19:00',
      '18:45',
    ],
    boton: 'Pagar mi reserva',
  },
  RESERVA_CONFIRMADA: {
    nombre: 'laprevia_reserva_confirmada',
    cuerpo:
      'Hola {{1}}, tu reserva {{2}} está confirmada: {{3}} el {{4}}. Tu comprobante está en el detalle de la reserva.',
    ejemplo: [
      'Ana',
      '7K3Q9X',
      'la Cancha 1',
      'sábado 5 de diciembre a las 19:00',
    ],
    boton: 'Ver mi reserva',
  },
  RECORDATORIO: {
    nombre: 'laprevia_recordatorio',
    cuerpo:
      'Hola {{1}}, te esperamos {{2}} en {{3}}, a las {{4}}. Tu código de reserva es {{5}}; muéstralo en recepción al llegar.',
    ejemplo: ['Ana', 'mañana', 'la Cancha 1', '19:00', '7K3Q9X'],
    boton: 'Ver mi reserva',
  },
  CHECK_IN: {
    nombre: 'laprevia_check_in',
    cuerpo:
      'Hola {{1}}, ya puedes hacer check-in para tu turno de las {{2}} en {{3}}. Acércate a recepción con tu código {{4}} para empezar a jugar.',
    ejemplo: ['Ana', '19:00', 'la Cancha 1', '7K3Q9X'],
    boton: 'Ver mi reserva',
  },
  NOVEDAD_DE_RESERVA: {
    nombre: 'laprevia_novedad_de_reserva',
    cuerpo:
      'Hola {{1}}, hay una novedad en tu reserva {{2}}: {{3}}. Revisa el detalle en la web de La Previa.',
    ejemplo: ['Ana', '7K3Q9X', 'registramos la devolución de S/ 30.00'],
    boton: 'Ver mi reserva',
  },
  RECLAMO_RESPONDIDO: {
    nombre: 'laprevia_reclamo_respondido',
    cuerpo:
      'Hola {{1}}, respondimos tu reclamo {{2}}. La respuesta está en tu correo y en la web de La Previa.',
    ejemplo: ['Ana', '000014-2026'],
    boton: 'Ver mi reclamo',
  },
} satisfies Record<string, PlantillaDeWhatsapp>;

export type NombreDePlantilla = keyof typeof PLANTILLAS;
