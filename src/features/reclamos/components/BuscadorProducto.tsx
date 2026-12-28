import { useState } from "react";
import { X } from "lucide-react";

import { useBuscarProductosCatalogo } from "@/features/productos/productos.hooks";

import { CONTROL } from "./estilos";

export type ProductoElegido = { id: number; nombre: string };

/** Producto del catálogo, para cuando no se sabe de qué pedido es. */
export default function BuscadorProducto({ id, valor, onCambio, disabled }: {
  id: string;
  valor: ProductoElegido | null;
  onCambio: (producto: ProductoElegido | null) => void;
  disabled?: boolean;
}) {
  const [texto, setTexto] = useState("");
  const buscado = texto.trim();
  const { data, isFetching, isError } = useBuscarProductosCatalogo({ q: buscado, por_pagina: 20 }, buscado.length >= 2);
  // El catálogo trae una fila por versión.
  const encontrados = [...new Map((data?.productos ?? []).map((item) => [item.producto_id, item])).values()].slice(0, 6);

  if (valor) return (
    <div className="flex h-10 items-center justify-between gap-2 rounded-lg border border-border px-3 text-sm">
      <span className="truncate text-foreground">{valor.nombre}</span>
      <button id={id} type="button" aria-label="Quitar producto" disabled={disabled} onClick={() => onCambio(null)} className="rounded p-1 text-muted-foreground hover:bg-secondary"><X className="h-4 w-4" /></button>
    </div>
  );
  return (
    <div>
      <input id={id} type="search" autoComplete="off" value={texto} onChange={(event) => setTexto(event.target.value)} placeholder="Escribe el nombre, medida o código…" disabled={disabled} className={CONTROL} />
      {buscado.length >= 2 && (
        <ul aria-label="Productos encontrados" className="mt-1 max-h-48 overflow-y-auto rounded-lg border border-border p-1">
          {encontrados.map((item) => (
            <li key={item.producto_id}>
              <button type="button" onClick={() => { onCambio({ id: item.producto_id, nombre: item.producto_nombre }); setTexto(""); }} className="flex w-full flex-col rounded-md px-3 py-1.5 text-left hover:bg-secondary">
                <span className="text-sm font-medium text-foreground">{item.producto_nombre}</span>
                <span className="text-xs text-muted-foreground">{item.producto_codigo}</span>
              </button>
            </li>
          ))}
          {encontrados.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">{isError ? "No se pudo buscar." : isFetching ? "Buscando…" : "No se encontraron productos."}</li>}
        </ul>
      )}
    </div>
  );
}
