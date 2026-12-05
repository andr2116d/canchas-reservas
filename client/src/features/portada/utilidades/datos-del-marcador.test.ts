import { describe, expect, it } from "vitest";
import { clubDePrueba } from "../../../../test/compartido/club/club-de-prueba";
import { datosDelMarcador } from "./datos-del-marcador";

describe("datosDelMarcador", () => {
  it("da las canchas por tamaño, el turno más barato, el adelanto más bajo y la anticipación para recuperar el adelanto", () => {
    expect(datosDelMarcador(clubDePrueba())).toEqual([
      { cifra: "3", titulo: "canchas", detalle: "2 de fútbol 5 y 1 de fútbol 7", enlace: "/canchas" },
      { cifra: "S/ 60", titulo: "el turno más barato", detalle: "Fútbol 5 de día, con IGV incluido.", enlace: "/precios" },
      { cifra: "S/ 30", titulo: "para separarlo", detalle: "El 50 % del turno. El resto, en el local.", enlace: "/precios" },
      { cifra: "24 h", titulo: "de anticipación", detalle: "para cancelar y recuperar el 100 % del adelanto.", enlace: "/legal/cancelaciones" },
    ]);
  });

  it("el turno más barato puede ser de noche y lleva su propio adelanto, con céntimos solo si los tiene", () => {
    const club = clubDePrueba();
    const tarifas = [{ ...club.tarifas[1], precioNoche: "59.90", adelantoNoche: "29.95" }, club.tarifas[0]];

    const [, precio, adelanto] = datosDelMarcador({ ...club, tarifas });

    expect(precio).toMatchObject({ cifra: "S/ 59.90", detalle: "Fútbol 7 de noche, con IGV incluido." });
    expect(adelanto.cifra).toBe("S/ 29.95");
  });

  it("con una sola cancha y una regla que solo tiene el rango desde 0 horas lo dice en singular y sin anticipación", () => {
    const club = clubDePrueba({
      canchas: [clubDePrueba().canchas[0]],
      cancelacion: [{ desdeHoras: 0, porcentaje: 50, ofreceCredito: false }],
    });

    const datos = datosDelMarcador(club);

    expect(datos[0]).toMatchObject({ cifra: "1", titulo: "cancha", detalle: "de fútbol 5" });
    expect(datos[3]).toMatchObject({ cifra: "50 %", titulo: "del adelanto", detalle: "vuelve si cancelas antes de que empiece el turno." });
  });

  it("no inventa lo que administración no guardó", () => {
    const club = clubDePrueba({ canchas: [], tarifas: [], adelanto: null, cancelacion: null });

    expect(datosDelMarcador(club)).toEqual([]);
  });
});
