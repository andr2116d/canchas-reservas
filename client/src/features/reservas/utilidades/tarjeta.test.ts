import { describe, expect, it } from "vitest";
import { erroresDeLaTarjeta, formatearNumero, formatearVencimiento, marcaDeLaTarjeta, numeroEnLaTarjeta } from "./tarjeta";

const HOY = new Date("2026-12-10T15:00:00-05:00");
const valida = { numero: "4111 1111 1111 1111", vencimiento: "09/30", cvv: "123" };

describe("marcaDeLaTarjeta", () => {
  it("reconoce Visa, Mastercard, American Express y Diners por sus primeros dígitos", () => {
    expect(marcaDeLaTarjeta("4111")).toBe("VISA");
    expect(marcaDeLaTarjeta("5200")).toBe("MASTERCARD");
    expect(marcaDeLaTarjeta("2221")).toBe("MASTERCARD");
    expect(marcaDeLaTarjeta("3782")).toBe("AMEX");
    expect(marcaDeLaTarjeta("3056")).toBe("DINERS");
    expect(marcaDeLaTarjeta("9999")).toBeUndefined();
  });
});

describe("formatearNumero", () => {
  it("agrupa de a 4, descarta lo que no es dígito y corta en 19", () => {
    expect(formatearNumero("4111-1111a1111 1111")).toBe("4111 1111 1111 1111");
    expect(formatearNumero("4".repeat(25)).replace(/ /g, "")).toHaveLength(19);
  });

  it("American Express va en grupos de 4, 6 y 5", () => {
    expect(formatearNumero("378282246310005")).toBe("3782 822463 10005");
  });
});

describe("formatearVencimiento", () => {
  it("pone la barra entre mes y año y deja solo 4 dígitos", () => {
    expect(formatearVencimiento("0930")).toBe("09/30");
    expect(formatearVencimiento("09/301")).toBe("09/30");
    expect(formatearVencimiento("1")).toBe("1");
  });
});

describe("erroresDeLaTarjeta", () => {
  it("una tarjeta válida no tiene errores", () => {
    expect(erroresDeLaTarjeta(valida, HOY)).toEqual({});
  });

  it("pide un número con el dígito verificador correcto", () => {
    expect(erroresDeLaTarjeta({ ...valida, numero: "4111 1111 1111 1112" }, HOY).numero).toBe("Revisa el número de la tarjeta.");
    expect(erroresDeLaTarjeta({ ...valida, numero: "" }, HOY).numero).toBe("Ingresa el número de la tarjeta.");
  });

  it("no acepta una tarjeta vencida ni un mes que no existe", () => {
    expect(erroresDeLaTarjeta({ ...valida, vencimiento: "11/26" }, HOY).vencimiento).toBe("La tarjeta está vencida.");
    expect(erroresDeLaTarjeta({ ...valida, vencimiento: "13/30" }, HOY).vencimiento).toBe("Ingresa el mes y el año como en la tarjeta: MM/AA.");
    expect(erroresDeLaTarjeta({ ...valida, vencimiento: "12/26" }, HOY)).toEqual({});
  });

  it("el CVV tiene 3 dígitos, o 4 en American Express", () => {
    expect(erroresDeLaTarjeta({ ...valida, cvv: "12" }, HOY).cvv).toBe("Ingresa los 3 dígitos del reverso.");
    const amex = { numero: "3782 822463 10005", vencimiento: "09/30", cvv: "123" };
    expect(erroresDeLaTarjeta(amex, HOY).cvv).toBe("Ingresa los 4 dígitos del frente.");
    expect(erroresDeLaTarjeta({ ...amex, cvv: "1234" }, HOY)).toEqual({});
  });

  it("en la tarjeta, el número escrito se completa con puntos hasta su largo", () => {
    expect(numeroEnLaTarjeta("4111 11")).toBe("4111 11•• •••• ••••");
    expect(numeroEnLaTarjeta("")).toBe("•••• •••• •••• ••••");
    expect(numeroEnLaTarjeta("3782 82")).toBe("3782 82•••• •••••");
  });
});
