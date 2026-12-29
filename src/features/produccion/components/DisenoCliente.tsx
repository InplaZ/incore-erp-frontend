import type { ReactNode } from "react";
import type { DisenoPedido } from "@/features/comercial/comercial.types";
import { EnlaceDiseno } from "@/features/productos/VistaArchivo";

/** Nombre y archivos del diseño tal como llegaron de la oferta, en una sola fila. Con `nombres`, el Jefe los puede escribir. */
export default function DisenoCliente({ diseno, nombres }: { diseno?: DisenoPedido | null; nombres?: ReactNode }) {
  if (!diseno && !nombres) return null;
  const { nombre_cara_a: caraA = "", nombre_cara_b: caraB = "", comentario = "", archivos = [] } = diseno ?? {};
  const datos = [
    ...(nombres ? [] : [["Diseño cara A", caraA || "Sin nombre en la oferta"]]),
    ...(!nombres && caraB ? [["Diseño cara B", caraB]] : []),
    ...(archivos.length ? [] : [["Archivos", "La oferta no tiene ninguno"]]),
    ...(comentario ? [["Comentario del cliente", comentario]] : []),
  ];
  return (
    <section aria-label="Diseño del cliente" className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-3 text-sm sm:flex-nowrap">
      {archivos.length > 0 && (
        <div className="flex shrink-0 flex-wrap gap-2">{archivos.map((archivo) => <EnlaceDiseno key={archivo} archivo={archivo} medida="h-14 w-14" />)}</div>
      )}
      {nombres}
      <dl className="flex min-w-0 flex-wrap gap-x-6 gap-y-2">
        {datos.map(([nombre, valor]) => (
          <div key={nombre} className="min-w-0 max-w-sm">
            <dt className="text-xs text-muted-foreground">{nombre}</dt>
            <dd className="whitespace-pre-wrap break-words font-semibold">{valor}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
