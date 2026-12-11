interface AntesDeLlegarProps {
  checkIn: { desde: string; hasta: string };
  direccion: string | null;
}

/** Lo que conviene saber antes de ir: desde y hasta qué hora se hace el check-in y dónde queda el local. */
export function AntesDeLlegar({ checkIn, direccion }: AntesDeLlegarProps) {
  return (
    <section aria-labelledby="antes-de-llegar" className="antes-de-llegar">
      <h2 id="antes-de-llegar">Antes de llegar</h2>
      <dl>
        <div><dt>Check-in</dt><dd>Desde las {checkIn.desde} hasta las {checkIn.hasta}, con tu código en recepción.</dd></div>
        {direccion && <div><dt>Dónde</dt><dd>{direccion}</dd></div>}
        <div><dt>Si quieren seguir jugando</dt><dd>Pidan el siguiente turno en recepción. Si sigue libre, pueden pagarlo completo hasta la tolerancia de llegada.</dd></div>
      </dl>
    </section>
  );
}
