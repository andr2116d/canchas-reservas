import type { VistaDelPago } from "@/features/reservas/servicios/pago.api";

/** Una reserva de S/ 80.00 con S/ 40.00 de adelanto, sin pagos ni crédito, en modo de demostración. */
export function vistaDelPagoDePrueba(cambios: Partial<VistaDelPago> = {}): VistaDelPago {
  return {
    codigo: "7K3Q9X",
    estado: "PENDIENTE_DE_PAGO",
    precio: "80.00",
    adelanto: "40.00",
    pagado: "0.00",
    credito: "0.00",
    falta: { ADELANTO: "40.00", TOTAL: "80.00" },
    cobrosAprobados: 0,
    maximoDeCobros: 3,
    maximoConYape: "2000.00",
    boletaSinDocumentoHasta: "700.00",
    conQr: { minimo: "6.00", maximo: "500.00" },
    qrEnCurso: null,
    venceEn: "2026-11-27T15:15:00.000Z",
    condiciones: { version: "2026-12-06", aceptarTerminos: false },
    modo: "DEMOSTRACION",
    credenciales: null,
    correo: "ana@correo.pe",
    largoMaximoDelCorreo: null,
    ...cambios,
  };
}
