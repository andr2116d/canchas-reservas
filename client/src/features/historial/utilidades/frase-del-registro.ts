import type { Accion, Categoria, Registro } from "../servicios/historial";

type Verbos = Partial<Record<Accion, string>>;

const CON_SUJETO: Partial<Record<Categoria, Verbos>> = {
  CAJA: {
    CIERRE_DE_CAJA: "registró el",
    REAPERTURA_DE_CAJA: "reabrió el",
    CORRECCION_DE_CAJA: "corrigió el",
    DEVOLUCION_EN_LINEA: "procesó la devolución en línea de",
    REINTENTO_DE_DEVOLUCION: "reintentó la devolución en línea de",
    REINTENTO_DE_COMPROBANTE: "reintentó el envío a SUNAT de",
  },
  CUENTAS: {
    ALTA: "creó la cuenta de",
    EDICION: "editó la cuenta de",
    DESACTIVACION: "desactivó la cuenta de",
    REACTIVACION: "reactivó la cuenta de",
    RESTABLECIMIENTO_DE_CONTRASENA: "restableció la contraseña de",
  },
  TARIFAS: { ALTA: "definió la tarifa de", EDICION: "cambió la tarifa de" },
  CANCHAS: {
    ALTA: "creó la cancha",
    EDICION: "editó la cancha",
    DESACTIVACION: "desactivó la cancha",
    REACTIVACION: "reactivó la cancha",
    ELIMINACION: "eliminó la cancha",
  },
  MANTENIMIENTO: {
    BLOQUEO: "bloqueó por mantenimiento",
    LIBERACION_DE_BLOQUEO: "liberó antes el mantenimiento de",
    RETIRO_DE_BLOQUEO: "quitó un bloqueo de",
  },
  ADICIONALES: {
    ALTA: "agregó el adicional",
    EDICION: "editó el adicional",
    DESACTIVACION: "desactivó el adicional",
    REACTIVACION: "reactivó el adicional",
    ELIMINACION: "eliminó el adicional",
  },
  RECLAMOS: {
    APERTURA: "abrió la",
    CLASIFICACION: "clasificó la",
    CAMBIO_DE_TIPO: "pasó a reclamo la",
    RESPUESTA: "respondió la",
  },
  RESERVAS: {
    SEPARACION: "separó la",
    CHECK_IN: "hizo el check-in de la",
    EXPIRACION: "dio por vencida la",
    ENTREGA_DE_MATERIAL: "entregó material para la",
    CORRECCION_DE_MATERIAL: "corrigió la entrega de material de la",
    RETIRO_DE_MATERIAL: "retiró material de la",
    DEVOLUCION_DE_MATERIAL: "registró la devolución de material de la",
    COBRO_DE_MATERIAL: "cobró el cargo de material de la",
    FINALIZACION: "finalizó el turno de la",
    RECORTE_DE_TURNOS: "quitó turnos de la",
    AMPLIACION_DE_RESERVA: "agregó un turno a la",
    CANCELACION: "canceló la",
    DEVOLUCION_ENTREGADA: "entregó una devolución de la",
    CREDITO_HABILITADO: "habilitó el crédito de la",
  },
};

/** Lo que no tiene un sujeto propio: la frase ya dice qué se cambió. */
const SIN_SUJETO: Partial<Record<Categoria, Verbos>> = {
  HORARIO: { ALTA: "definió el horario de atención", EDICION: "cambió el horario de atención" },
  CANCELACION: { ALTA: "definió la regla de cancelación", EDICION: "cambió la regla de cancelación" },
  ADELANTO: { ALTA: "definió el adelanto mínimo", EDICION: "cambió el adelanto mínimo" },
  PLAZO_DE_PAGO: { ALTA: "definió el plazo para pagar el adelanto", EDICION: "cambió el plazo para pagar el adelanto" },
  TOPE_DE_TURNOS: { ALTA: "definió los turnos seguidos por reserva", EDICION: "cambió los turnos seguidos por reserva" },
  VENTANA_DE_LLEGADA: { ALTA: "definió la ventana de check-in", EDICION: "cambió la ventana de check-in" },
  DATOS_DEL_LOCAL: { ALTA: "registró los datos del local", EDICION: "actualizó los datos del local" },
  ACCESOS: { INICIO_DE_SESION: "inició sesión" },
  CUENTAS: {
    CONFIRMACION_DE_DATOS: "confirmó sus datos",
    EDICION_PROPIA: "corrigió sus datos",
    CAMBIO_DE_CONTRASENA: "cambió su contraseña",
    CAMBIO_DE_CORREO: "cambió su correo",
    CAMBIO_DE_DOCUMENTO: "cambió su tipo de documento",
    PEDIDO_DE_RECUPERACION: "pidió restablecer su contraseña",
  },
};

/** Qué hizo la persona, en palabras, y qué resaltar: «cambió la tarifa de» **Fútbol 7**. */
export function fraseDelRegistro({ categoria, accion, sujeto }: Pick<Registro, "categoria" | "accion" | "sujeto">): { verbo: string; sujeto: string | null } {
  const sinSujeto = SIN_SUJETO[categoria]?.[accion];
  if (sinSujeto) return { verbo: sinSujeto, sujeto: null };
  return { verbo: CON_SUJETO[categoria]?.[accion] ?? "hizo un cambio en", sujeto };
}
