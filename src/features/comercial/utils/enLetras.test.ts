import { describe, expect, it } from "vitest";
import { enLetras } from "./enLetras";

describe("enLetras", () => {
  it.each([
    ["1", "uno"], ["16", "dieciséis"], ["100", "cien"], ["101", "ciento uno"], ["500", "quinientos"], ["1000", "mil"],
    ["21000", "veintiún mil"], ["31000", "treinta y un mil"], ["50000", "cincuenta mil"], ["150000", "ciento cincuenta mil"], ["100000", "cien mil"],
    ["1000000", "un millón"], ["10000500", "diez millones quinientos"], ["21000000", "veintiún millones"], ["1000000000", "mil millones"],
    ["10", "diez"], ["12.5", "doce coma cinco"], ["12.50", "doce coma cinco"], ["0.05", "cero coma cero cinco"], ["3.25", "tres coma veinticinco"],
  ])("%s → %s", (cantidad, letras) => expect(enLetras(cantidad)).toBe(letras));
  it("no dice nada si no hay cantidad", () => {
    expect(["", "0", "-5", "abc"].map(enLetras)).toEqual(["", "", "", ""]);
  });
});
