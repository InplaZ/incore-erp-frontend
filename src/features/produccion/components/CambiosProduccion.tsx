import { Check } from "lucide-react";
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

function Tabla({ cambios, columnas }: { cambios: CambioOT[]; columnas: [antes: string, ahora: string] }) {
  const conMotivo = cambios.some((cambio) => cambio.motivo);
  return (
    <div className="mt-1.5 overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-xs"><tr>
          {["Dato", ...columnas, ...(conMotivo ? ["Motivo"] : [])].map((titulo) => <th key={titulo} className="py-1 pr-4 font-medium">{titulo}</th>)}
        </tr></thead>
        <tbody className="divide-y divide-amber-200">
          {cambios.map((cambio) => (
            <tr key={`${cambio.area}-${cambio.campo}`} className="align-top">
              <td className="py-1.5 pr-4">{cambio.area} · {cambio.campo}</td>
              <td className="py-1.5 pr-4">{cambio.anterior || "—"}</td>
              <td className="py-1.5 pr-4 font-bold">{cambio.nuevo || "—"}</td>
              {conMotivo && <td className="py-1.5">{cambio.motivo}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const aviso = "rounded-md border border-amber-300 bg-amber-50 p-3 text-amber-950";

/** Para la ejecutiva: primero qué cambió, comparado con lo que ella confirmó. */
export function ComparacionOT({ cambios, nota }: { cambios: CambiosOT; nota?: string }) {
  const { modificados, completados, correcciones } = cambios;
  return (
    <div className="space-y-2 text-sm">
      {correcciones.length > 0 && (
        <div className={aviso}>
          <p className="font-semibold">Corregida después de tu última revisión</p>
          <Tabla cambios={correcciones} columnas={["Antes", "Ahora"]} />
        </div>
      )}
      {modificados.length > 0 && (
        <div className={aviso}>
          <p className="font-semibold">Producción cambió {modificados.length} {modificados.length === 1 ? "dato" : "datos"} de lo que confirmaste</p>
          <Tabla cambios={modificados} columnas={["Confirmado", "En la OT"]} />
        </div>
      )}
      {!modificados.length && !correcciones.length && (
        <p className="flex items-center gap-2 rounded-md border border-emerald-300 bg-emerald-50 p-3 text-emerald-900">
          <Check aria-hidden className="h-4 w-4 shrink-0" />Producción no cambió las características que confirmaste.
        </p>
      )}
      {completados.length > 0 && (
        <details className="rounded-md border border-border px-3 py-2">
          <summary className="cursor-pointer font-medium">Datos que completó Producción ({completados.length})</summary>
          <Lista cambios={completados} conAnterior={false} />
        </details>
      )}
      {nota && <p><strong>Observaciones de Producción:</strong> {nota}</p>}
    </div>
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
