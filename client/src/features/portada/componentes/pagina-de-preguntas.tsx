import type { ClubPublico } from "@/compartido/club/servicios/club";
import { TemaDePreguntas } from "./preguntas/pregunta";
import { PreguntasDeCancelar } from "./preguntas/preguntas-de-cancelar";
import { PreguntasDePagar } from "./preguntas/preguntas-de-pagar";
import { PreguntasDeReservar } from "./preguntas/preguntas-de-reservar";
import { PreguntasDeReclamos, PreguntasDeTuCuenta } from "./preguntas/preguntas-de-tu-cuenta";
import { PreguntasDeCanchasYMaterial, PreguntasDelPartido } from "./preguntas/preguntas-del-partido";

type DatosDeLasPreguntas = Pick<ClubPublico, "minutosParaPagar" | "llegada" | "adelanto" | "cancelacion" | "adicionales" | "turnosPorReserva" | "pagoConQr">;

/** Los temas en el orden en que se viven: de reservar a reclamar, cada uno con sus preguntas. */
function temas(club: DatosDeLasPreguntas) {
  return [
    { id: "reservar", titulo: "Reservar", preguntas: <PreguntasDeReservar minutosParaPagar={club.minutosParaPagar} turnosPorReserva={club.turnosPorReserva} /> },
    { id: "pagar", titulo: "Pagar", preguntas: <PreguntasDePagar adelanto={club.adelanto} pagoConQr={club.pagoConQr !== false} /> },
    { id: "cancelar", titulo: "Cancelar y devoluciones", preguntas: <PreguntasDeCancelar cancelacion={club.cancelacion} pagoConQr={club.pagoConQr !== false} /> },
    { id: "el-dia-del-partido", titulo: "El día del partido", preguntas: <PreguntasDelPartido llegada={club.llegada} /> },
    { id: "canchas-y-material", titulo: "Canchas y material", preguntas: <PreguntasDeCanchasYMaterial adicionales={club.adicionales} /> },
    { id: "tu-cuenta", titulo: "Tu cuenta y tus datos", preguntas: <PreguntasDeTuCuenta /> },
    { id: "reclamos", titulo: "Reclamos", preguntas: <PreguntasDeReclamos /> },
  ];
}

/**
 * Todo lo que se suele preguntar, por temas, con un índice para saltar a cada uno. Las respuestas usan
 * las reglas que guardó administración: el plazo para pagar, el adelanto, la cancelación y la llegada.
 */
export function PaginaDePreguntas({ club }: { club: DatosDeLasPreguntas }) {
  const lista = temas(club);
  return (
    <div className="tarjeta-del-sitio preguntas-por-tema">
      <nav aria-label="Temas" className="preguntas-por-tema__indice">
        <ul>
          {lista.map((tema) => <li key={tema.id}><a href={`#${tema.id}`}>{tema.titulo}</a></li>)}
        </ul>
      </nav>
      <div className="flex flex-col gap-10">
        {lista.map((tema) => <TemaDePreguntas key={tema.id} id={tema.id} titulo={tema.titulo}>{tema.preguntas}</TemaDePreguntas>)}
      </div>
    </div>
  );
}
