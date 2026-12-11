import { describe, expect, it } from "vitest";
import { fraseDelRegistro } from "./frase-del-registro";

describe("fraseDelRegistro", () => {
  it.each([
    { categoria: "TARIFAS", accion: "EDICION", sujeto: "Fútbol 7", verbo: "cambió la tarifa de", destacado: "Fútbol 7" },
    { categoria: "TARIFAS", accion: "ALTA", sujeto: "Fútbol 5", verbo: "definió la tarifa de", destacado: "Fútbol 5" },
    { categoria: "HORARIO", accion: "EDICION", sujeto: "Horario de atención", verbo: "cambió el horario de atención", destacado: null },
    { categoria: "CANCELACION", accion: "ALTA", sujeto: "Regla de cancelación", verbo: "definió la regla de cancelación", destacado: null },
    { categoria: "ADELANTO", accion: "EDICION", sujeto: "Adelanto mínimo", verbo: "cambió el adelanto mínimo", destacado: null },
    { categoria: "CUENTAS", accion: "RESTABLECIMIENTO_DE_CONTRASENA", sujeto: "Rosa Díaz", verbo: "restableció la contraseña de", destacado: "Rosa Díaz" },
    { categoria: "CANCHAS", accion: "ELIMINACION", sujeto: "Cancha 3", verbo: "eliminó la cancha", destacado: "Cancha 3" },
    { categoria: "MANTENIMIENTO", accion: "BLOQUEO", sujeto: "Cancha 2", verbo: "bloqueó por mantenimiento", destacado: "Cancha 2" },
    { categoria: "ADICIONALES", accion: "EDICION", sujeto: "Balón", verbo: "editó el adicional", destacado: "Balón" },
    { categoria: "CUENTAS", accion: "CAMBIO_DE_CORREO", sujeto: "Valeria León", verbo: "cambió su correo", destacado: null },
    { categoria: "CUENTAS", accion: "PEDIDO_DE_RECUPERACION", sujeto: "Rosa Quispe", verbo: "pidió restablecer su contraseña", destacado: null },
    { categoria: "ACCESOS", accion: "INICIO_DE_SESION", sujeto: null, verbo: "inició sesión", destacado: null },
    { categoria: "RECLAMOS", accion: "APERTURA", sujeto: "Hoja 000014-2026", verbo: "abrió la", destacado: "Hoja 000014-2026" },
    { categoria: "RECLAMOS", accion: "CLASIFICACION", sujeto: "Hoja 000014-2026", verbo: "clasificó la", destacado: "Hoja 000014-2026" },
    { categoria: "RECLAMOS", accion: "CAMBIO_DE_TIPO", sujeto: "Hoja 000014-2026", verbo: "pasó a reclamo la", destacado: "Hoja 000014-2026" },
    { categoria: "RECLAMOS", accion: "RESPUESTA", sujeto: "Hoja 000014-2026", verbo: "respondió la", destacado: "Hoja 000014-2026" },
    { categoria: "RESERVAS", accion: "SEPARACION", sujeto: "Reserva 7K3Q9X", verbo: "separó la", destacado: "Reserva 7K3Q9X" },
    { categoria: "RESERVAS", accion: "EXPIRACION", sujeto: "Reserva 7K3Q9X", verbo: "dio por vencida la", destacado: "Reserva 7K3Q9X" },
    { categoria: "PLAZO_DE_PAGO", accion: "ALTA", sujeto: "Plazo para pagar el adelanto", verbo: "definió el plazo para pagar el adelanto", destacado: null },
    { categoria: "PLAZO_DE_PAGO", accion: "EDICION", sujeto: "Plazo para pagar el adelanto", verbo: "cambió el plazo para pagar el adelanto", destacado: null },
    { categoria: "TOPE_DE_TURNOS", accion: "ALTA", sujeto: "Turnos seguidos por reserva", verbo: "definió los turnos seguidos por reserva", destacado: null },
    { categoria: "TOPE_DE_TURNOS", accion: "EDICION", sujeto: "Turnos seguidos por reserva", verbo: "cambió los turnos seguidos por reserva", destacado: null },
    { categoria: "VENTANA_DE_LLEGADA", accion: "ALTA", sujeto: "Ventana de check-in", verbo: "definió la ventana de check-in", destacado: null },
    { categoria: "VENTANA_DE_LLEGADA", accion: "EDICION", sujeto: "Ventana de check-in", verbo: "cambió la ventana de check-in", destacado: null },
    { categoria: "DATOS_DEL_LOCAL", accion: "ALTA", sujeto: "Datos del local", verbo: "registró los datos del local", destacado: null },
    { categoria: "DATOS_DEL_LOCAL", accion: "EDICION", sujeto: "Datos del local", verbo: "actualizó los datos del local", destacado: null },
    { categoria: "RESERVAS", accion: "CHECK_IN", sujeto: "Reserva 7K3Q9X", verbo: "hizo el check-in de la", destacado: "Reserva 7K3Q9X" },
    { categoria: "RESERVAS", accion: "CANCELACION", sujeto: "Reserva 7K3Q9X", verbo: "canceló la", destacado: "Reserva 7K3Q9X" },
    { categoria: "RESERVAS", accion: "DEVOLUCION_ENTREGADA", sujeto: "Reserva 7K3Q9X", verbo: "entregó una devolución de la", destacado: "Reserva 7K3Q9X" },
    { categoria: "RESERVAS", accion: "CREDITO_HABILITADO", sujeto: "Reserva 7K3Q9X", verbo: "habilitó el crédito de la", destacado: "Reserva 7K3Q9X" },
    { categoria: "CAJA", accion: "DEVOLUCION_EN_LINEA", sujeto: "Reserva 7K3Q9X", verbo: "procesó la devolución en línea de", destacado: "Reserva 7K3Q9X" },
    { categoria: "CAJA", accion: "REINTENTO_DE_DEVOLUCION", sujeto: "Reserva 7K3Q9X", verbo: "reintentó la devolución en línea de", destacado: "Reserva 7K3Q9X" },
    { categoria: "CAJA", accion: "REINTENTO_DE_COMPROBANTE", sujeto: "B001-00000014", verbo: "reintentó el envío a SUNAT de", destacado: "B001-00000014" },
  ] as const)("$categoria · $accion", ({ categoria, accion, sujeto, verbo, destacado }) => {
    expect(fraseDelRegistro({ categoria, accion, sujeto })).toEqual({ verbo, sujeto: destacado });
  });
});
