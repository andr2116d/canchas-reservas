import { describe, expect, it } from "vitest";
import { tipoDeFicha } from "./ficha-del-cliente";

describe("tipoDeFicha", () => {
  it("nombra la cuenta web y la ficha sin cuenta de recepción", () => {
    expect(tipoDeFicha(true)).toBe("Cuenta web");
    expect(tipoDeFicha(false)).toBe("Sin cuenta");
  });
});
