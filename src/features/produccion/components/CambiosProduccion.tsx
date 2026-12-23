import type { CambioOT, CambiosOT } from "@/features/comercial/comercial.types";

function Lista({ cambios, conAnterior = true, conMotivo = false }: {
  cambios: CambioOT[];
  conAnterior?: boolean;
  conMotivo?: boolean;
}) {
  return (
    <ul className="mt-1 space-y-0.5">
      {cambios.map((cambio) => (
        <li key={`${cambio.area}-${cambio.campo}`}>
          {cambio.area} · {cambio.campo}: {conAnterior && <>{cambio.anterior || "—"} → </>}
          <strong>{cambio.nuevo || "—"}</strong>
          {conMotivo && cambio.motivo && ` (${cambio.motivo})`}
        </li>
      ))}
    </ul>
  );
}

/** Lo que Producción cambió en la OT frente a lo que confirmó el cliente. */
export default function CambiosProduccion({ cambios, nota }: { cambios: CambiosOT; nota?: string }) {
  const { modificados, completados, correcciones } = cambios;
  return (
    <div className="mt-2 space-y-2 text-xs">
      {correcciones.length > 0 && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-2 text-amber-900">
          <p className="font-semibold">Corregida después de la última revisión</p>
          <Lista cambios={correcciones} conMotivo />
        </div>
      )}
      {modificados.length > 0 ? (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-2 text-amber-900">
          <p className="font-semibold">Producción cambió lo que confirmó el cliente</p>
          <Lista cambios={modificados} />
        </div>
      ) : (
        <p className="text-muted-foreground">Sin cambios respecto a lo confirmado por el cliente.</p>
      )}
      {completados.length > 0 && (
        <details className="rounded-md border border-border p-2">
          <summary className="cursor-pointer font-medium">
            Datos que completó Producción ({completados.length})
          </summary>
          <Lista cambios={completados} conAnterior={false} />
        </details>
      )}
      {nota && <p className="text-muted-foreground">Observaciones de Producción: {nota}</p>}
    </div>
  );
}
