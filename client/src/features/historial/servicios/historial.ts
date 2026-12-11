export type Categoria = "CUENTAS" | "TARIFAS" | "HORARIO" | "CANCELACION" | "ADELANTO" | "PLAZO_DE_PAGO" | "TOPE_DE_TURNOS" | "VENTANA_DE_LLEGADA" | "CANCHAS" | "MANTENIMIENTO" | "ADICIONALES" | "ACCESOS" | "RECLAMOS" | "RESERVAS" | "DATOS_DEL_LOCAL" | "CAJA";

export type Accion =
  | "ALTA"
  | "EDICION"
  | "DESACTIVACION"
  | "REACTIVACION"
  | "ELIMINACION"
  | "RESTABLECIMIENTO_DE_CONTRASENA"
  | "CONFIRMACION_DE_DATOS"
  | "EDICION_PROPIA"
  | "CAMBIO_DE_CONTRASENA"
  | "CAMBIO_DE_CORREO"
  | "CAMBIO_DE_DOCUMENTO"
  | "PEDIDO_DE_RECUPERACION"
  | "BLOQUEO"
  | "LIBERACION_DE_BLOQUEO"
  | "RETIRO_DE_BLOQUEO"
  | "INICIO_DE_SESION"
  | "APERTURA"
  | "CLASIFICACION"
  | "CAMBIO_DE_TIPO"
  | "RESPUESTA"
  | "SEPARACION"
  | "CHECK_IN"
  | "EXPIRACION"
  | "ENTREGA_DE_MATERIAL"
  | "CORRECCION_DE_MATERIAL"
  | "RETIRO_DE_MATERIAL"
  | "DEVOLUCION_DE_MATERIAL"
  | "COBRO_DE_MATERIAL"
  | "FINALIZACION"
  | "AUSENCIA"
  | "CORRECCION_DE_AUSENCIA"
  | "REUBICACION"
  | "RECORTE_DE_TURNOS"
  | "AMPLIACION_DE_RESERVA"
  | "CANCELACION"
  | "DEVOLUCION_ENTREGADA"
  | "CREDITO_HABILITADO"
  | "CIERRE_DE_CAJA"
  | "REAPERTURA_DE_CAJA"
  | "CORRECCION_DE_CAJA"
  | "DEVOLUCION_EN_LINEA"
  | "REINTENTO_DE_DEVOLUCION"
  | "REINTENTO_DE_COMPROBANTE";

export interface LineaDeDetalle {
  campo: string;
  antes: string | null;
  despues: string | null;
}

/** Un registro del historial: quién, cuándo, qué y el detalle ya escrito para leerse. */
export interface Registro {
  id: string;
  ocurridoEn: string;
  categoria: Categoria;
  accion: Accion;
  importante: boolean;
  /** Sin id cuando lo hizo el sistema, como una reserva que vence. */
  autor: { id: number | null; nombre: string };
  sujeto: string | null;
  detalle: LineaDeDetalle[];
}

export interface PaginaDelHistorial {
  registros: Registro[];
  total: number;
  pagina: number;
  porPagina: number;
  paginas: number;
}

export interface Autor {
  id: number;
  nombre: string;
  rol: "ADMINISTRADOR" | "RECEPCIONISTA";
}

export const CATEGORIAS: { valor: Categoria; texto: string }[] = [
  { valor: "CUENTAS", texto: "Cuentas" },
  { valor: "TARIFAS", texto: "Tarifas" },
  { valor: "HORARIO", texto: "Horario" },
  { valor: "CANCELACION", texto: "Cancelación" },
  { valor: "ADELANTO", texto: "Adelanto" },
  { valor: "PLAZO_DE_PAGO", texto: "Plazo de pago" },
  { valor: "TOPE_DE_TURNOS", texto: "Turnos por reserva" },
  { valor: "CANCHAS", texto: "Canchas" },
  { valor: "MANTENIMIENTO", texto: "Mantenimiento" },
  { valor: "ADICIONALES", texto: "Adicionales" },
  { valor: "ACCESOS", texto: "Accesos" },
  { valor: "RECLAMOS", texto: "Reclamos" },
  { valor: "RESERVAS", texto: "Reservas" },
  { valor: "VENTANA_DE_LLEGADA", texto: "Ventana de check-in" },
  { valor: "DATOS_DEL_LOCAL", texto: "Datos del local" },
  { valor: "CAJA", texto: "Caja" },
];

export const ACCIONES: { valor: Accion; texto: string }[] = [
  { valor: "ALTA", texto: "Creación" },
  { valor: "EDICION", texto: "Edición" },
  { valor: "DESACTIVACION", texto: "Desactivación" },
  { valor: "REACTIVACION", texto: "Reactivación" },
  { valor: "ELIMINACION", texto: "Eliminación" },
  { valor: "RESTABLECIMIENTO_DE_CONTRASENA", texto: "Contraseña restablecida" },
  { valor: "CONFIRMACION_DE_DATOS", texto: "Datos confirmados" },
  { valor: "EDICION_PROPIA", texto: "Datos propios corregidos" },
  { valor: "CAMBIO_DE_CONTRASENA", texto: "Contraseña cambiada" },
  { valor: "CAMBIO_DE_CORREO", texto: "Correo cambiado" },
  { valor: "CAMBIO_DE_DOCUMENTO", texto: "Tipo de documento cambiado" },
  { valor: "PEDIDO_DE_RECUPERACION", texto: "Restablecimiento pedido" },
  { valor: "BLOQUEO", texto: "Bloqueo" },
  { valor: "LIBERACION_DE_BLOQUEO", texto: "Liberación de bloqueo" },
  { valor: "RETIRO_DE_BLOQUEO", texto: "Retiro de bloqueo" },
  { valor: "INICIO_DE_SESION", texto: "Inicio de sesión" },
  { valor: "APERTURA", texto: "Hoja abierta" },
  { valor: "CLASIFICACION", texto: "Clasificación" },
  { valor: "CAMBIO_DE_TIPO", texto: "Queja pasada a reclamo" },
  { valor: "RESPUESTA", texto: "Respuesta" },
  { valor: "SEPARACION", texto: "Reserva separada" },
  { valor: "CHECK_IN", texto: "Check-in" },
  { valor: "EXPIRACION", texto: "Reserva vencida" },
  { valor: "ENTREGA_DE_MATERIAL", texto: "Entrega de material" },
  { valor: "CORRECCION_DE_MATERIAL", texto: "Corrección de material" },
  { valor: "RETIRO_DE_MATERIAL", texto: "Retiro de material" },
  { valor: "DEVOLUCION_DE_MATERIAL", texto: "Devolución de material" },
  { valor: "COBRO_DE_MATERIAL", texto: "Cobro de material" },
  { valor: "FINALIZACION", texto: "Finalización de turno" },
  { valor: "AUSENCIA", texto: "Ausencia" },
  { valor: "CORRECCION_DE_AUSENCIA", texto: "Ausencia corregida" },
  { valor: "REUBICACION", texto: "Reubicación" },
  { valor: "RECORTE_DE_TURNOS", texto: "Recorte de turnos" },
  { valor: "AMPLIACION_DE_RESERVA", texto: "Ampliación de reserva" },
  { valor: "CANCELACION", texto: "Cancelación" },
  { valor: "DEVOLUCION_ENTREGADA", texto: "Devolución entregada" },
  { valor: "CREDITO_HABILITADO", texto: "Crédito habilitado" },
  { valor: "CIERRE_DE_CAJA", texto: "Cierre de caja" },
  { valor: "REAPERTURA_DE_CAJA", texto: "Reapertura de caja" },
  { valor: "CORRECCION_DE_CAJA", texto: "Corrección de caja" },
  { valor: "DEVOLUCION_EN_LINEA", texto: "Devolución en línea" },
  { valor: "REINTENTO_DE_DEVOLUCION", texto: "Reintento de devolución" },
  { valor: "REINTENTO_DE_COMPROBANTE", texto: "Reintento de comprobante" },
];

/** Las acciones que puede tener cada categoría, para no ofrecer combinaciones vacías. */
export const ACCIONES_POR_CATEGORIA: Record<Categoria, Accion[]> = {
  CUENTAS: [
    "ALTA",
    "EDICION",
    "DESACTIVACION",
    "REACTIVACION",
    "RESTABLECIMIENTO_DE_CONTRASENA",
    "CONFIRMACION_DE_DATOS",
    "EDICION_PROPIA",
    "CAMBIO_DE_CONTRASENA",
    "CAMBIO_DE_CORREO",
    "CAMBIO_DE_DOCUMENTO",
    "PEDIDO_DE_RECUPERACION",
  ],
  TARIFAS: ["ALTA", "EDICION"],
  HORARIO: ["ALTA", "EDICION"],
  CANCELACION: ["ALTA", "EDICION"],
  ADELANTO: ["ALTA", "EDICION"],
  PLAZO_DE_PAGO: ["ALTA", "EDICION"],
  TOPE_DE_TURNOS: ["ALTA", "EDICION"],
  CANCHAS: ["ALTA", "EDICION", "DESACTIVACION", "REACTIVACION", "ELIMINACION"],
  MANTENIMIENTO: ["BLOQUEO", "LIBERACION_DE_BLOQUEO", "RETIRO_DE_BLOQUEO"],
  ADICIONALES: ["ALTA", "EDICION", "DESACTIVACION", "REACTIVACION", "ELIMINACION"],
  ACCESOS: ["INICIO_DE_SESION"],
  RECLAMOS: ["APERTURA", "CLASIFICACION", "CAMBIO_DE_TIPO", "RESPUESTA"],
  RESERVAS: ["SEPARACION", "CHECK_IN", "EXPIRACION", "AUSENCIA", "CORRECCION_DE_AUSENCIA", "REUBICACION", "RECORTE_DE_TURNOS", "AMPLIACION_DE_RESERVA", "ENTREGA_DE_MATERIAL", "CORRECCION_DE_MATERIAL", "RETIRO_DE_MATERIAL", "DEVOLUCION_DE_MATERIAL", "COBRO_DE_MATERIAL", "FINALIZACION", "CANCELACION", "DEVOLUCION_ENTREGADA", "CREDITO_HABILITADO"],
  VENTANA_DE_LLEGADA: ["ALTA", "EDICION"],
  DATOS_DEL_LOCAL: ["ALTA", "EDICION"],
  CAJA: [
    "CIERRE_DE_CAJA",
    "REAPERTURA_DE_CAJA",
    "CORRECCION_DE_CAJA",
    "DEVOLUCION_EN_LINEA",
    "REINTENTO_DE_DEVOLUCION",
    "REINTENTO_DE_COMPROBANTE",
  ],
};

export const TEXTO_DE_CATEGORIA = Object.fromEntries(CATEGORIAS.map(({ valor, texto }) => [valor, texto])) as Record<Categoria, string>;
