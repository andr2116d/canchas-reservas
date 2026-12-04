import { describe, expect, it } from "vitest";
import { clubDePrueba } from "../../../../test/compartido/club/club-de-prueba";
import { fichasDeLasCanchas } from "./fichas-de-las-canchas";

describe("fichasDeLasCanchas", () => {
  it("cada cancha lleva su descripción, sus detalles, el precio de su turno y el enlace para reservarla", () => {
    const [primera] = fichasDeLasCanchas(clubDePrueba());

    expect(primera).toEqual({
      id: 1,
      nombre: "Cancha 1",
      tipo: "FUTBOL_5",
      descripcion: "Cancha de fútbol 5 con luz para jugar de día y de noche. Junto al ingreso.",
      detalles: ["Bancas"],
      turno: "Turno de 1 h, IGV incluido",
      precios: [
        { franja: "De día", monto: "60.00" },
        { franja: "De noche", monto: "80.00" },
      ],
      enlace: "/reservar?tipo=FUTBOL_5&cancha=1",
    });
  });

  it("una cancha sin luz dice que se juega solo de día y no muestra precio de noche", () => {
    const sinLuz = fichasDeLasCanchas(clubDePrueba())[1];

    expect(sinLuz.descripcion).toBe("Cancha de fútbol 5 solo con luz natural: se juega de día.");
    expect(sinLuz.precios).toEqual([{ franja: "De día", monto: "60.00" }]);
  });

  it("sin tarifa de su tipo no inventa precio ni ofrece reservarla", () => {
    const club = clubDePrueba({ tarifas: [] });

    expect(fichasDeLasCanchas(club)[0]).toMatchObject({ precios: [], enlace: null, turno: null });
  });

  it("ordena por nombre, con los números en su orden", () => {
    const club = clubDePrueba({
      canchas: ["Cancha 10", "Cancha 2", "Cancha 1"].map((nombre, i) => ({ ...clubDePrueba().canchas[0], id: i + 1, nombre })),
    });

    expect(fichasDeLasCanchas(club).map(({ nombre }) => nombre)).toEqual(["Cancha 1", "Cancha 2", "Cancha 10"]);
  });
});
