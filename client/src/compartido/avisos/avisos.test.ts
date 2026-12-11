import { describe, expect, it } from "vitest";
import { describirAviso } from "./avisos";

describe("describirAviso", () => {
  it("una reserva nueva lleva a recepción a su agenda y a administración al historial de reservas", () => {
    const aviso = { tipo: "NUEVA_RESERVA", referencia: "7K3Q9X" } as const;

    expect(describirAviso(aviso, "RECEPCIONISTA")).toEqual({ titulo: "Nueva reserva 7K3Q9X", enlace: "/recepcion" });
    expect(describirAviso(aviso, "ADMINISTRADOR")).toEqual({
      titulo: "Nueva reserva 7K3Q9X",
      enlace: "/administracion/historial?categoria=RESERVAS",
    });
  });

  it("un pago en línea lleva al titular a su reserva y al personal a donde sigue las reservas", () => {
    const aviso = { tipo: "RESERVA_PAGADA", referencia: "7K3Q9X" } as const;

    expect(describirAviso(aviso, "JUGADOR")).toEqual({ titulo: "Recibimos el pago de tu reserva 7K3Q9X", enlace: "/inicio/mis-reservas/7K3Q9X" });
    expect(describirAviso(aviso, "RECEPCIONISTA")).toEqual({ titulo: "Pago en línea de la reserva 7K3Q9X", enlace: "/recepcion" });
  });

  it("una cancelación con devolución pendiente lleva al personal a lo que hay por devolver", () => {
    const aviso = { tipo: "CANCELACION_CON_DEVOLUCION", referencia: "7K3Q9X" } as const;

    expect(describirAviso(aviso, "RECEPCIONISTA")).toEqual({ titulo: "Cancelación con devolución pendiente: 7K3Q9X", enlace: "/recepcion/cancelaciones" });
    expect(describirAviso(aviso, "ADMINISTRADOR").enlace).toBe("/administracion/cancelaciones");
  });

  it("al jugador le avisa que se canceló su reserva, que se registró su devolución o que tiene un crédito", () => {
    expect(describirAviso({ tipo: "RESERVA_CANCELADA", referencia: "7K3Q9X" }, "JUGADOR")).toEqual({
      titulo: "Se canceló tu reserva 7K3Q9X",
      enlace: "/inicio/mis-reservas/7K3Q9X",
    });
    expect(describirAviso({ tipo: "DEVOLUCION_REGISTRADA", referencia: "7K3Q9X" }, "JUGADOR")).toEqual({
      titulo: "Registramos una devolución de tu reserva 7K3Q9X",
      enlace: "/inicio/mis-reservas/7K3Q9X",
    });
    expect(describirAviso({ tipo: "CREDITO_HABILITADO", referencia: "7K3Q9X" }, "JUGADOR")).toEqual({
      titulo: "Ya tienes el crédito de tu reserva 7K3Q9X",
      enlace: "/inicio/mis-reservas",
    });
  });

  it("al jugador le avisa que su reserva venció y lo lleva a ella", () => {
    expect(describirAviso({ tipo: "RESERVA_VENCIDA", referencia: "7K3Q9X" }, "JUGADOR")).toEqual({
      titulo: "Tu reserva 7K3Q9X venció",
      enlace: "/inicio/mis-reservas/7K3Q9X",
    });
  });

  it("al jugador le avisa que le cambiaron la cancha y lo lleva a su reserva", () => {
    expect(describirAviso({ tipo: "RESERVA_REUBICADA", referencia: "7K3Q9X" }, "JUGADOR")).toEqual({
      titulo: "Cambiamos la cancha de tu reserva 7K3Q9X",
      enlace: "/inicio/mis-reservas/7K3Q9X",
    });
  });

  it("al jugador marcado como ausente lo lleva al Libro de Reclamaciones por si no está de acuerdo", () => {
    expect(describirAviso({ tipo: "RESERVA_AUSENTE", referencia: "7K3Q9X" }, "JUGADOR")).toEqual({
      titulo: "Marcamos tu reserva 7K3Q9X como ausente. Si no estás de acuerdo, déjanos tu reclamo",
      enlace: "/libro-de-reclamaciones",
    });
  });

  it("a administración le dice quién pidió restablecer su contraseña y la lleva a su ficha", () => {
    const aviso = { tipo: "RESTABLECIMIENTO_SOLICITADO", referencia: "7" } as const;

    expect(describirAviso(aviso, "ADMINISTRADOR", { "7": "Rosa Quispe" })).toEqual({
      titulo: "Rosa Quispe pidió restablecer su contraseña",
      enlace: "/administracion/recepcionistas/7",
    });
  });

  it("mientras llega el nombre, el aviso dice «Una recepcionista»", () => {
    expect(describirAviso({ tipo: "RESTABLECIMIENTO_SOLICITADO", referencia: "7" }, "ADMINISTRADOR").titulo).toBe(
      "Una recepcionista pidió restablecer su contraseña",
    );
  });

  it("a administración le avisa de un pico de hojas y la lleva a los reclamos por responder", () => {
    expect(describirAviso({ tipo: "PICO_DE_HOJAS", referencia: "000020-2026" }, "ADMINISTRADOR")).toEqual({
      titulo: "Llegaron muchas hojas de reclamación en una hora: revisa si son reales",
      enlace: "/administracion/reclamos",
    });
  });

  it("al jugador le avisa si una emergencia afecta su reserva y ofrece sus opciones", () => {
    expect(describirAviso({ tipo: "RESERVA_AFECTADA_POR_EMERGENCIA", referencia: "7K3Q9X" }, "JUGADOR")).toEqual({
      titulo: "Tu reserva 7K3Q9X fue afectada por una emergencia: elige devolución, reprogramación o crédito",
      enlace: "/inicio/mis-reservas/7K3Q9X",
    });
  });

  it("a administración le avisa de la hoja por vencer o vencida y la lleva a responderla", () => {
    expect(describirAviso({ tipo: "RECLAMO_POR_VENCER", referencia: "000007-2026" }, "ADMINISTRADOR")).toEqual({
      titulo: "La hoja 000007-2026 está por vencer: quedan 3 días hábiles o menos para responderla",
      enlace: "/administracion/reclamos/000007-2026",
    });
    expect(describirAviso({ tipo: "RECLAMO_VENCIDO", referencia: "000003-2026" }, "ADMINISTRADOR")).toEqual({
      titulo: "La hoja 000003-2026 venció sin respuesta: respóndela cuanto antes",
      enlace: "/administracion/reclamos/000003-2026",
    });
  });

  it("los reclamos siguen llevando a su hoja", () => {
    expect(describirAviso({ tipo: "NUEVO_RECLAMO", referencia: "000014-2026" }, "ADMINISTRADOR").enlace).toBe("/administracion/reclamos/000014-2026");
    expect(describirAviso({ tipo: "RECLAMO_RESPONDIDO", referencia: "000014-2026" }, "JUGADOR").enlace).toBe("/inicio/reclamos/000014-2026");
  });
});
