import { z } from "zod";
import { DIAS_DE_LA_SEMANA } from "@/compartido/horario/horario";
import { campoCon, reglaDeCorreo, reglasDeDatosPersonales, type Regla } from "@/compartido/formulario/reglas-de-datos-personales";
import { DISTRITOS_DE_TRUJILLO } from "../utilidades/distritos";
import { reglaDeRuc } from "@/compartido/formulario/regla-de-ruc";
import { reglaDeDireccion, reglaDeRazonSocial } from "../utilidades/texto-del-local";

/** Un teléfono que el local puede no tener: vacío es válido. */
const opcional = (regla: Regla): Regla => (valor) => (valor.trim() === "" ? undefined : regla(valor));

const reglaDeFijo: Regla = (valor) => {
  const limpio = valor.trim();
  if (!/^\d+$/.test(limpio)) return "El teléfono fijo solo debe contener números.";
  if (!limpio.startsWith("0")) return "El teléfono fijo empieza con el código de ciudad: 0.";
  if (limpio.length !== 9) return "El teléfono fijo tiene 9 dígitos con el código de ciudad.";
};

const reglaDelCorreo: Regla = (valor) => (valor.trim() === "" ? "Ingresa el correo." : reglaDeCorreo(valor));

const reglaDeDistrito: Regla = (valor) => (DISTRITOS_DE_TRUJILLO.some((d) => d.valor === valor) ? undefined : "Elige el distrito.");

/** El formato de cada dato del local; las reglas de fondo las vuelve a revisar el server. */
export const esquemaDeDatosDelLocal = z
  .object({
    razonSocial: campoCon(reglaDeRazonSocial),
    ruc: campoCon(reglaDeRuc),
    direccion: campoCon(reglaDeDireccion),
    distrito: campoCon(reglaDeDistrito),
    celular: campoCon(opcional(reglasDeDatosPersonales("ajena").celular)),
    fijo: campoCon(opcional(reglaDeFijo)),
    correo: campoCon(reglaDelCorreo),
    horarioDeOficina: z
      .object({
        dias: z.array(z.enum(DIAS_DE_LA_SEMANA)).min(1, "Elige al menos un día de atención."),
        abre: z.string(),
        cierra: z.string(),
      })
      .refine((horario) => horario.cierra > horario.abre, { path: ["cierra"], message: "El cierre debe ser después de la apertura." }),
  })
  .superRefine((datos, contexto) => {
    if (datos.celular.trim() === "" && datos.fijo.trim() === "") {
      contexto.addIssue({ code: "custom", path: ["celular"], message: "Ingresa al menos un teléfono: celular o fijo." });
    }
  });

export type DatosDelFormularioDelLocal = z.infer<typeof esquemaDeDatosDelLocal>;
