import { Link } from "react-router-dom";

import { useReclamos } from "../reclamos.hooks";
import { nombreEstado } from "../reclamos.model";
import RegistrarReclamoBoton from "./RegistrarReclamoBoton";

const A_LA_VISTA = 3;

/** En la ficha del cliente: los reclamos abiertos y cómo registrar otro. */
export default function ReclamosCliente({ clienteId }: { clienteId: number }) {
  const { data, isError } = useReclamos({ cuenta_comercial: clienteId, terminados: "false", page_size: A_LA_VISTA });
  const total = data?.count ?? 0;
  return (
    <section aria-label="Reclamos del cliente" className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-5 py-3 text-sm text-foreground ${total > 0 ? "border-destructive/30 bg-destructive/5" : "border-border bg-card"}`}>
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <strong>{isError ? "No se pudieron cargar los reclamos" : !data ? "Reclamos" : total === 0 ? "Sin reclamos abiertos" : total === 1 ? "1 reclamo abierto" : `${total} reclamos abiertos`}</strong>
        {data?.results.map((reclamo) => (
          <span key={reclamo.id}><Link to={`/reclamos/${reclamo.id}`} className="font-medium text-primary hover:underline">{reclamo.numero}</Link> · {reclamo.motivo_label} · {nombreEstado(reclamo)}</span>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-4 font-medium text-primary">
        {/* También los terminados: la búsqueda por cliente está en la lista de reclamos. */}
        <Link to={`/reclamos?ver=${total > 0 ? "en_proceso" : "terminados"}&cliente=${clienteId}`} className="hover:underline">{total > 0 ? "Ver todos" : "Ver terminados"}</Link>
        <RegistrarReclamoBoton cliente={clienteId} className="hover:underline" />
      </div>
    </section>
  );
}
