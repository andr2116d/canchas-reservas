import { describe, expect, it } from "vitest";
import { fechaDelDashboard, formatearAporte, porcentajeCobrado, rutaDelDashboard } from "./indicadores";

describe("Indicadores del dashboard", () => {
  it("muestra soles con céntimos y convierte minutos a horas", () => {
    expect(formatearAporte(1250, "centimos")).toBe("S/ 12.50");
    expect(formatearAporte(90, "minutos")).toBe("1.5 h");
    expect(formatearAporte(7, "turnos")).toBe("7");
  });

  it("muestra la fecha local y conserva los extremos de un rango", () => {
    expect(fechaDelDashboard("2026-11-29", "2026-11-29")).toBe("Domingo 29 nov · Lima");
    expect(fechaDelDashboard("2024-02-01", "2024-02-29")).toBe("01/02/2024 al 29/02/2024 · Lima");
  });

  it("calcula el porcentaje sin dividir por cero y admite cobros fuera de la proyección", () => {
    expect(porcentajeCobrado(3000, 9000)).toBe(33);
    expect(porcentajeCobrado(3000, 0)).toBe(0);
    expect(porcentajeCobrado(12000, 6000)).toBe(200);
    expect(porcentajeCobrado(-3000, 6000)).toBe(-50);
  });

  it("mantiene el mes al navegar entre el resumen y el detalle", () => {
    expect(rutaDelDashboard("mes", "saldo-por-cobrar", "2024-02")).toBe(
      "/administracion?periodo=mes&mes=2024-02&indicador=saldo-por-cobrar#detalle-del-indicador",
    );
    expect(rutaDelDashboard("mes", undefined, "2024-02")).toBe("/administracion?periodo=mes&mes=2024-02#dashboard");
    expect(rutaDelDashboard("semana", undefined, "2024-02")).toBe("/administracion?periodo=semana#dashboard");
  });
});
