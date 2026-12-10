import { describe, expect, it } from "vitest";
import { aCentimosExactos, enTextoDeSoles, haciaAbajo, haciaArriba } from "./redondeo";

describe("redondeo a 10 céntimos", () => {
  it.each([
    [8333, 8330, 8340],
    [8330, 8330, 8330],
    [5, 0, 10],
  ])("%i céntimos van hacia abajo a %i y hacia arriba a %i", (centimos, abajo, arriba) => {
    expect(haciaAbajo(centimos)).toBe(abajo);
    expect(haciaArriba(centimos)).toBe(arriba);
  });

  it("lee soles escritos con punto o coma y los vuelve a escribir con dos decimales", () => {
    expect(aCentimosExactos("41,67")).toBe(4167);
    expect(enTextoDeSoles(4170)).toBe("41.70");
  });
});
