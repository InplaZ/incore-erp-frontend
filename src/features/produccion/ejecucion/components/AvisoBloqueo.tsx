import { Link } from "react-router-dom";

/** Por qué el ID todavía no puede iniciar, con la pantalla donde se resuelve. */
export function AvisoBloqueo({ bloqueo, ordenId, pedidoId }: { bloqueo: string | null; ordenId: number; pedidoId?: number }) {
  if (!bloqueo) return null;
  const porAprobar = bloqueo.startsWith("Orden de trabajo");
  return (
    <div className="pid-banner prg-banner-edit">
      Todavía no se puede iniciar. {bloqueo}{" "}
      {porAprobar
        ? <Link className="pid-link" to={pedidoId ? `/pedido?pedido=${pedidoId}` : "/pedido"}>Ver pedido</Link>
        : <Link className="pid-link" to={`/produccion/liberacion?id=${ordenId}`}>Homologación</Link>}
    </div>
  );
}
