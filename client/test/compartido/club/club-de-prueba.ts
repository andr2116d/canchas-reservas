import type { ClubPublico } from "@/compartido/club/servicios/club";

/** Un club con dos canchas de fútbol 5 (una sin luz), una de fútbol 7 y todo configurado. */
export function clubDePrueba(cambios: Partial<ClubPublico> = {}): ClubPublico {
  return {
    canchas: [
      { id: 1, nombre: "Cancha 1", tipo: "FUTBOL_5", tieneIluminacion: true, caracteristicas: ["BANCAS"], nota: "Junto al ingreso." },
      { id: 2, nombre: "Cancha 2", tipo: "FUTBOL_5", tieneIluminacion: false, caracteristicas: [], nota: null },
      { id: 3, nombre: "Cancha 3", tipo: "FUTBOL_7", tieneIluminacion: true, caracteristicas: ["GRADERIAS"], nota: null },
    ],
    tarifas: [
      { tipo: "FUTBOL_5", precioDia: "60.00", precioNoche: "80.00", duracionDelTurnoHoras: 1, adelantoDia: "30.00", adelantoNoche: "40.00", cruzaLaNoche: false },
      { tipo: "FUTBOL_7", precioDia: "120.00", precioNoche: "150.00", duracionDelTurnoHoras: 2, adelantoDia: "60.00", adelantoNoche: "75.00", cruzaLaNoche: false },
    ],
    horario: { dias: [{ dia: "LUNES", abre: "08:00", cierra: "23:00", inicioDeLaNoche: "18:00" }] },
    adelanto: 50,
    cancelacion: [
      { desdeHoras: 24, porcentaje: 100, ofreceCredito: true },
      { desdeHoras: 0, porcentaje: 0, ofreceCredito: false },
    ],
    adicionales: [{ nombre: "Balón", descripcion: "N.º 5", precio: "45.00" }],
    local: {
      razonSocial: "Inversiones La Previa S.A.C.",
      ruc: "20131312955",
      direccion: "Av. América Sur 1234, Víctor Larco Herrera, Trujillo, La Libertad",
      celular: "987654321",
      fijo: "044123456",
      correo: "contacto@laprevia.pe",
      horarioDeOficina: { dias: ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES"], abre: "08:00", cierra: "16:00" },
    },
    minutosParaPagar: 15,
    llegada: { minutosAntes: 30, minutosDespues: 15 },
    turnosPorReserva: 4,
    pagoConQr: true,
    ...cambios,
  };
}
