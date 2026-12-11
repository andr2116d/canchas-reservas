import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { clubDePrueba } from "../../../../test/compartido/club/club-de-prueba";
import { apartadosDeLasCancelaciones, VIGENCIA_DE_LAS_CANCELACIONES } from "../documentos/cancelaciones";
import { APARTADOS_DE_LAS_COOKIES, VIGENCIA_DE_LAS_COOKIES } from "../documentos/cookies";
import { apartadosDeLosTerminos, VIGENCIA_DE_LOS_TERMINOS } from "../documentos/terminos";
import { apartadosDeLaPrivacidad, VIGENCIA_DE_LA_PRIVACIDAD } from "../documentos/privacidad";
import { DocumentoLegal } from "./documento-legal";

describe("DocumentoLegal", () => {
  it("dice desde cuándo rige, enlaza los otros documentos legales y tiene un índice que lleva a cada apartado", () => {
    render(<DocumentoLegal rutaActual="/legal/terminos" titulo="Términos y condiciones" resumen="…" vigenteDesde="24 de noviembre de 2026" apartados={apartadosDeLosTerminos(null)} />);

    expect(screen.getByRole("heading", { level: 1, name: "Términos y condiciones" })).toBeInTheDocument();
    expect(screen.getByText(/Vigente desde el/)).toHaveTextContent("24 de noviembre de 2026");
    const documentos = screen.getByRole("navigation", { name: "Documentos legales" });
    expect(within(documentos).getByRole("link", { name: "Términos y condiciones" })).toHaveAttribute("aria-current", "page");
    expect(within(documentos).getByRole("link", { name: "Cancelaciones y devoluciones" })).toHaveAttribute("href", "/legal/cancelaciones");
    expect(within(documentos).getByRole("link", { name: "Privacidad" })).toHaveAttribute("href", "/legal/privacidad");
    expect(within(documentos).getByRole("link", { name: "Cookies" })).toHaveAttribute("href", "/legal/cookies");
    const indice = screen.getByRole("navigation", { name: "En esta página" });
    expect(within(indice).getByRole("link", { name: "¿Quién presta el servicio?" })).toHaveAttribute("href", "#quien");
  });

  it("la política de cancelaciones muestra la regla guardada con un ejemplo en soles", () => {
    const club = clubDePrueba();
    render(<DocumentoLegal titulo="Cancelaciones" resumen="…" vigenteDesde="hoy" apartados={apartadosDeLasCancelaciones(club)} />);

    const regla = screen.getByRole("table");
    expect(regla).toHaveTextContent("24 horas antes o más");
    expect(regla).toHaveTextContent("Recibes S/ 100.00");
    expect(screen.getByText(/El adelanto es el 50 %/)).toBeInTheDocument();
  });

  it("la política de cancelaciones explica las tres formas de recibir la devolución y que lo pagado con QR no vuelve al QR", () => {
    render(<DocumentoLegal titulo="Cancelaciones" resumen="…" vigenteDesde="hoy" apartados={apartadosDeLasCancelaciones(clubDePrueba())} />);

    expect(screen.getByRole("heading", { name: "¿Cómo recibo lo que se devuelve?" })).toBeInTheDocument();
    expect(screen.getByText(/A los medios con que pagaste/)).toBeInTheDocument();
    expect(screen.getByText(/Todo en recepción/)).toBeInTheDocument();
    expect(screen.getByText(/Todo como crédito/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "¿Y si pagué con QR?" })).toBeInTheDocument();
    expect(screen.getByText(/no se puede devolver al QR/)).toBeInTheDocument();
    expect(screen.getByText(/lo pagado con tarjeta solo vuelve a esa tarjeta o queda como crédito/)).toBeInTheDocument();
  });

  it("la política de cancelaciones dice que lo pagado con tarjeta o con crédito nunca se entrega en dinero", () => {
    render(<DocumentoLegal titulo="Cancelaciones" resumen="…" vigenteDesde="hoy" apartados={apartadosDeLasCancelaciones(clubDePrueba())} />);

    expect(screen.getByText(/Lo pagado con crédito vuelve a tu crédito/)).toBeInTheDocument();
    expect(screen.getByText(/No se ofrece si algo de lo que se devuelve se pagó con tarjeta o con crédito/)).toBeInTheDocument();
    expect(screen.getByText(/lo pagado con tarjeta solo vuelve a esa tarjeta o queda como crédito/)).toHaveTextContent(
      "Lo pagado con crédito vuelve siempre como crédito: no se entrega en dinero.",
    );
  });

  it("los términos dicen que lo pagado con QR se devuelve como crédito o en recepción, y lo de tarjeta o crédito nunca en efectivo", () => {
    render(<DocumentoLegal titulo="Términos" resumen="…" vigenteDesde="hoy" apartados={apartadosDeLosTerminos(null)} />);

    expect(screen.getByText(/Lo pagado con QR no se devuelve al QR: se devuelve como crédito o en recepción/)).toHaveTextContent(
      "lo pagado con tarjeta nunca se entrega en efectivo y lo pagado con crédito vuelve a tu crédito",
    );
  });

  it("los términos dicen cuánto se retiene el turno, cuántas reservas por pagar hay y cómo se paga", () => {
    render(<DocumentoLegal titulo="Términos" resumen="…" vigenteDesde="hoy" apartados={apartadosDeLosTerminos(null)} />);

    expect(screen.getByText(/el turno queda separado durante el plazo para pagar que se muestra/i)).toBeInTheDocument();
    expect(screen.getByText(/si no pagas el adelanto en ese plazo, la reserva vence/i)).toBeInTheDocument();
    expect(screen.getByText(/hasta 2 reservas por pagar a la vez/i)).toBeInTheDocument();
    expect(screen.getByText(/en hasta 3 partes/i)).toBeInTheDocument();
  });

  it("los términos explican que los montos van en múltiplos de 10 céntimos, redondeados a favor del jugador", () => {
    render(<DocumentoLegal titulo="Términos" resumen="…" vigenteDesde="hoy" apartados={apartadosDeLosTerminos(null)} />);

    expect(screen.getByRole("heading", { name: "¿Por qué los montos terminan en 0?" })).toBeInTheDocument();
    expect(screen.getByText(/ya no circulan monedas de 1 ni de 5 céntimos/i)).toHaveTextContent(/lo que pagas, hacia abajo; lo que se te devuelve, hacia arriba/);
    expect(screen.getByText(/un turno que vale S\/ 83.33 cuesta S\/ 83.30/)).toBeInTheDocument();
    expect(screen.getByText(/entregas S\/ 29.70 y los 5 céntimos quedan a tu favor/)).toBeInTheDocument();
  });

  it("la política de cancelaciones dice que lo devuelto se redondea a 10 céntimos a tu favor", () => {
    const club = clubDePrueba();
    render(<DocumentoLegal titulo="Cancelaciones" resumen="…" vigenteDesde="hoy" apartados={apartadosDeLasCancelaciones(club)} />);

    expect(screen.getByText(/Si el porcentaje deja céntimos sueltos, se redondea hacia arriba a 10 céntimos/)).toHaveTextContent(
      "el 50 % de un adelanto de S/ 41.70 es S/ 20.85 y recibes S/ 20.90",
    );
  });

  it("los términos explican el check-in y que recepción valida la cuenta con el documento", () => {
    render(<DocumentoLegal titulo="Términos" resumen="…" vigenteDesde="hoy" apartados={apartadosDeLosTerminos(null)} />);

    expect(screen.getByText(/haz el check-in en recepción con el código de tu reserva/i)).toBeInTheDocument();
    expect(screen.getByText(/en tu primer check-in, recepción mira tu documento para validar tu cuenta/i)).toBeInTheDocument();
  });

  it("los términos dicen quién presta el servicio con su razón social, RUC y dirección", () => {
    render(<DocumentoLegal titulo="Términos" resumen="…" vigenteDesde="24 de noviembre de 2026" apartados={apartadosDeLosTerminos(clubDePrueba().local)} />);

    expect(screen.getByText(/Inversiones La Previa S\.A\.C\., con RUC 20131312955 y domicilio en Av\. América Sur 1234/)).toBeInTheDocument();
    expect(screen.queryByText("se configura en administración")).not.toBeInTheDocument();
  });

  it("la privacidad dice que cada comprobante electrónico se envía a SUNAT y para qué se piden los datos de la factura", () => {
    render(<DocumentoLegal titulo="Privacidad" resumen="…" vigenteDesde="hoy" apartados={apartadosDeLaPrivacidad(clubDePrueba().local)} />);

    expect(screen.getByText(/Enviamos a SUNAT las boletas, facturas y notas de crédito/)).toHaveTextContent("se emite sin tu nombre ni tu documento");
    expect(screen.getByText(/La nota de crédito conserva la identificación/)).toBeInTheDocument();
    expect(screen.getByText("Emitir la factura a nombre de la empresa.")).toBeInTheDocument();
  });

  it("la privacidad da el correo de atención para los derechos ARCO", () => {
    render(<DocumentoLegal titulo="Privacidad" resumen="…" vigenteDesde="24 de noviembre de 2026" apartados={apartadosDeLaPrivacidad(clubDePrueba().local)} />);

    expect(screen.getAllByRole("link", { name: "contacto@laprevia.pe" })[0]).toHaveAttribute("href", "mailto:contacto@laprevia.pe");
  });

  it("la privacidad nombra a quienes tratan los datos por encargo y dónde los guardan", () => {
    render(<DocumentoLegal titulo="Privacidad" resumen="…" vigenteDesde="3 de diciembre de 2026" apartados={apartadosDeLaPrivacidad(clubDePrueba().local)} />);

    const encargados = screen.getByRole("table", { name: "Quiénes tratan tus datos por encargo" });
    expect(encargados).toHaveTextContent("Culqi");
    expect(encargados).toHaveTextContent("Amazon Web Services");
    expect(encargados).toHaveTextContent("las fotos de comprobantes de recepción");
    expect(encargados).toHaveTextContent("Amazon Simple Email Service");
    expect(encargados).toHaveTextContent("Estados Unidos");
    expect(encargados).toHaveTextContent("En el Perú y en el extranjero");
    expect(within(encargados).getByRole("link", { name: "política de privacidad de Culqi" })).toHaveAttribute("href", "https://culqi.com/static/files/proteccion_de_datos_personales.pdf");
    expect(screen.getByText(/En los pagos en línea, los datos de tu tarjeta o de Yape van directamente a la pasarela/)).toBeInTheDocument();
  });

  it("la privacidad dice que el DNI se busca en APIs Perú y que recepción valida la cuenta sin copiar el documento", () => {
    render(<DocumentoLegal titulo="Privacidad" resumen="…" vigenteDesde="6 de diciembre de 2026" apartados={apartadosDeLaPrivacidad(clubDePrueba().local)} />);

    const encargados = screen.getByRole("table", { name: "Quiénes tratan tus datos por encargo" });
    expect(encargados).toHaveTextContent("APIs Perú");
    expect(encargados).toHaveTextContent("Recibe solo el número de tu DNI o de tu RUC");
    expect(encargados).toHaveTextContent("la razón social y la dirección fiscal cuando pides factura");
    expect(screen.getByText(/no copiamos ni fotografiamos tu documento/i)).toBeInTheDocument();
  });

  it("ante una falla del local, términos y cancelaciones ofrecen otra cancha o crédito para otro día y devuelven lo no jugado", () => {
    const { container } = render(<DocumentoLegal titulo="Términos" resumen="…" vigenteDesde="hoy" apartados={apartadosDeLosTerminos(null)} />);
    const { container: cancelaciones } = render(<DocumentoLegal titulo="Cancelaciones" resumen="…" vigenteDesde="hoy" apartados={apartadosDeLasCancelaciones(clubDePrueba())} />);

    for (const documento of [container, cancelaciones]) {
      expect(documento).toHaveTextContent("otra cancha del mismo tamaño en el mismo horario");
      expect(documento).toHaveTextContent("un crédito por todo lo pagado para jugar otro día sin costo");
      expect(documento).toHaveTextContent("se devuelve en proporción la parte no jugada");
    }
  });

  it("sin datos del local, los legales dicen que se configuran en administración", () => {
    render(<DocumentoLegal titulo="Privacidad" resumen="…" vigenteDesde="24 de noviembre de 2026" apartados={apartadosDeLaPrivacidad(null)} />);

    expect(screen.getAllByText("se configura en administración").length).toBeGreaterThan(0);
  });

  it("las cancelaciones dicen en cuántos días hábiles se devuelve", () => {
    render(<DocumentoLegal titulo="Cancelaciones" resumen="…" vigenteDesde="hoy" apartados={apartadosDeLasCancelaciones(clubDePrueba())} />);

    expect(screen.getByText(/en un máximo de 15 días hábiles/)).toBeInTheDocument();
    expect(screen.queryByText(/se precisan antes de publicar/)).not.toBeInTheDocument();
  });

  it("sin regla guardada no inventa porcentajes", () => {
    render(<DocumentoLegal titulo="Cancelaciones" resumen="…" vigenteDesde="hoy" apartados={apartadosDeLasCancelaciones({ cancelacion: null, adelanto: null })} />);

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByText("aún no se publica")).toBeInTheDocument();
  });

  it("los términos cubren varios turnos con el tope configurado, salida anticipada, llegada tarde y reserva sin cuenta", () => {
    render(<DocumentoLegal titulo="Términos" resumen="…" vigenteDesde="hoy" apartados={apartadosDeLosTerminos(null, 6)} />);

    expect(screen.getByText(/hasta 6 turnos seguidos/i)).toBeInTheDocument();
    expect(screen.getByText(/hasta 6 turnos sin pagar en total/i)).toBeInTheDocument();
    expect(screen.getByText(/reservar y pagar sin crear una cuenta/i)).toBeInTheDocument();
    expect(screen.getByText(/se propone una boleta sin documento hasta ese mismo importe/i)).toBeInTheDocument();
    expect(screen.getByText(/solo al medio en línea con que pagaste/i)).toBeInTheDocument();
    expect(screen.getByText(/el local puede volver a venderlos/i)).toBeInTheDocument();
    expect(screen.getByText(/tolerancia llega hasta después del inicio del último turno/i)).toBeInTheDocument();
  });

  it("las cancelaciones explican la regla hora por hora con ejemplo en soles, quitar turnos, salida anticipada y reserva sin cuenta", () => {
    render(<DocumentoLegal titulo="Cancelaciones" resumen="…" vigenteDesde="hoy" apartados={apartadosDeLasCancelaciones(clubDePrueba())} />);

    expect(screen.getByRole("heading", { name: "¿Cómo se calcula si reservé varios turnos seguidos?" })).toBeInTheDocument();
    expect(screen.getByText(/hora por hora/i)).toBeInTheDocument();
    expect(screen.getByText(/18:00 a 19:00 y de 19:00 a 20:00/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "¿Puedo quitar los últimos turnos o irme antes?" })).toBeInTheDocument();
    expect(screen.getByText(/el local puede volver a venderlos/i)).toBeInTheDocument();
    expect(screen.getByText(/si reservaste sin cuenta, la devolución vuelve solo al medio en línea con que pagaste/i)).toBeInTheDocument();
  });

  it("la privacidad cubre los datos de reservas sin cuenta y las cookies incluyen reserva_invitada", () => {
    render(<DocumentoLegal titulo="Privacidad" resumen="…" vigenteDesde="hoy" apartados={apartadosDeLaPrivacidad(clubDePrueba().local)} />);

    expect(screen.getByText(/usamos los datos de contacto para gestionar tu reserva/i)).toBeInTheDocument();
    expect(screen.getByText(/enlace privado de tu reserva/i)).toBeInTheDocument();

    render(<DocumentoLegal titulo="Cookies" resumen="…" vigenteDesde="hoy" apartados={APARTADOS_DE_LAS_COOKIES} />);
    expect(screen.getByText("reserva_invitada")).toBeInTheDocument();
    expect(screen.getByText(/Hasta 365 días/i)).toBeInTheDocument();
  });

  it("sin QR, términos y cancelaciones omiten reglas de QR, hablan de 2 partes y avisan que QR llega pronto", () => {
    render(<DocumentoLegal titulo="Términos" resumen="…" vigenteDesde="hoy" apartados={apartadosDeLosTerminos(null, 4, false)} />);

    expect(screen.getByText(/en hasta 2 partes con tarjeta o Yape \(pronto también con QR\)/)).toBeInTheDocument();
    expect(screen.getByText(/Con tarjeta o Yape se cobran los céntimos exactos/)).toBeInTheDocument();
    expect(screen.queryByText(/3 partes|Lo pagado con QR|si pagaste con QR/i)).not.toBeInTheDocument();
  });

  it("sin QR, la política de cancelaciones omite el apartado del QR y su mención al vencer", () => {
    render(<DocumentoLegal titulo="Cancelaciones" resumen="…" vigenteDesde="hoy" apartados={apartadosDeLasCancelaciones(clubDePrueba({ pagoConQr: false }))} />);

    expect(screen.queryByRole("heading", { name: "¿Y si pagué con QR?" })).not.toBeInTheDocument();
    expect(screen.queryByText(/pago con QR/i)).not.toBeInTheDocument();
  });

  it("todos los documentos legales comparten la misma fecha de vigencia", () => {
    expect(new Set([VIGENCIA_DE_LOS_TERMINOS, VIGENCIA_DE_LAS_CANCELACIONES, VIGENCIA_DE_LA_PRIVACIDAD, VIGENCIA_DE_LAS_COOKIES])).toEqual(new Set(["11 de diciembre de 2026"]));
  });
});
