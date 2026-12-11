import { describe, expect, it } from "vitest";
import { momentoDelLocal, saldoEnElLocal, textoDelPlazo, tiempoRestante, ventanaDeCheckIn } from "./textos-de-la-reserva";

describe("textos de la reserva", () => {
  it("escribe un momento con el día y la hora de Lima", () => {
    expect(momentoDelLocal("2026-11-28T00:00:00.000Z")).toBe("vie 27 nov, 19:00");
  });

  it("dice cuánto se devuelve en cada plazo, y que el crédito es opcional", () => {
    const hasta = "2026-11-28T00:00:00.000Z";

    expect(textoDelPlazo({ hasta, porcentaje: 100, ofreceCredito: true })).toEqual({
      cuando: "Hasta el vie 27 nov, 19:00",
      que: "Se devuelve el 100 % del adelanto, o crédito si lo prefieres",
    });
    expect(textoDelPlazo({ hasta, porcentaje: 50, ofreceCredito: false }).que).toBe("Se devuelve el 50 % del adelanto");
    expect(textoDelPlazo({ hasta, porcentaje: 0, ofreceCredito: false }).que).toBe("El adelanto no se devuelve");
  });

  it("resta el adelanto del precio sin perder céntimos", () => {
    expect(saldoEnElLocal("80.00", "40.00")).toBe("40.00");
    expect(saldoEnElLocal("83.33", "41.67")).toBe("41.66");
    expect(saldoEnElLocal("50.10", "50.10")).toBe("0.00");
  });

  it("escribe el tiempo que falta en minutos y segundos", () => {
    expect(tiempoRestante(15 * 60)).toBe("15:00");
    expect(tiempoRestante(65)).toBe("1:05");
    expect(tiempoRestante(0)).toBe("0:00");
  });

  it("la ventana de check-in va de N minutos antes del inicio a M minutos después", () => {
    expect(ventanaDeCheckIn("19:00", { minutosAntes: 30, minutosDespues: 15 })).toEqual({ desde: "18:30", hasta: "19:15" });
  });

  it("en varios turnos la tolerancia llega hasta M minutos después del inicio del último turno", () => {
    expect(ventanaDeCheckIn("18:00", { minutosAntes: 30, minutosDespues: 15 }, "20:00")).toEqual({ desde: "17:30", hasta: "20:15" });
  });

  it("la ventana de check-in no pasa a otro día", () => {
    expect(ventanaDeCheckIn("00:10", { minutosAntes: 30, minutosDespues: 15 })).toEqual({ desde: "00:00", hasta: "00:25" });
    expect(ventanaDeCheckIn("23:30", { minutosAntes: 0, minutosDespues: 45 })).toEqual({ desde: "23:30", hasta: "23:59" });
  });
});
