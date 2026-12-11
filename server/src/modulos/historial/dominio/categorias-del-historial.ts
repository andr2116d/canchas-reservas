/** De dónde viene cada registro del historial. */
export const CATEGORIAS = [
  'CUENTAS',
  'TARIFAS',
  'HORARIO',
  'CANCELACION',
  'ADELANTO',
  'PLAZO_DE_PAGO',
  'TOPE_DE_TURNOS',
  'CANCHAS',
  'MANTENIMIENTO',
  'ADICIONALES',
  'ACCESOS',
  'RECLAMOS',
  'RESERVAS',
  'VENTANA_DE_LLEGADA',
  'DATOS_DEL_LOCAL',
  'CAJA',
] as const;

export type Categoria = (typeof CATEGORIAS)[number];

export const ACCIONES = [
  'ALTA',
  'EDICION',
  'DESACTIVACION',
  'REACTIVACION',
  'ELIMINACION',
  'RESTABLECIMIENTO_DE_CONTRASENA',
  'CONFIRMACION_DE_DATOS',
  'EDICION_PROPIA',
  'CAMBIO_DE_CONTRASENA',
  'CAMBIO_DE_CORREO',
  'CAMBIO_DE_DOCUMENTO',
  'PEDIDO_DE_RECUPERACION',
  'VALIDACION_DE_IDENTIDAD',
  'BLOQUEO',
  'LIBERACION_DE_BLOQUEO',
  'RETIRO_DE_BLOQUEO',
  'INICIO_DE_SESION',
  'APERTURA',
  'CLASIFICACION',
  'CAMBIO_DE_TIPO',
  'RESPUESTA',
  'SEPARACION',
  'CHECK_IN',
  'EXPIRACION',
  'ENTREGA_DE_MATERIAL',
  'CORRECCION_DE_MATERIAL',
  'RETIRO_DE_MATERIAL',
  'DEVOLUCION_DE_MATERIAL',
  'COBRO_DE_MATERIAL',
  'FINALIZACION',
  'AUSENCIA',
  'CORRECCION_DE_AUSENCIA',
  'REUBICACION',
  'RECORTE_DE_TURNOS',
  'AMPLIACION_DE_RESERVA',
  'CANCELACION',
  'DEVOLUCION_ENTREGADA',
  'CREDITO_HABILITADO',
  'CIERRE_DE_CAJA',
  'REAPERTURA_DE_CAJA',
  'CORRECCION_DE_CAJA',
] as const;

export type Accion = (typeof ACCIONES)[number];

export const esCategoria = (valor: string): valor is Categoria =>
  (CATEGORIAS as readonly string[]).includes(valor);

export const esAccion = (valor: string): valor is Accion =>
  (ACCIONES as readonly string[]).includes(valor);
