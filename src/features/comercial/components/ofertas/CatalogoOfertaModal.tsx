
import { Layers3, ShoppingBag, X } from "lucide-react";
import RequerimientoStepBusquedaProducto from "../requerimientos/RequerimientoStepBusquedaProducto";
import type { ProductoBusquedaResultado } from "../../comercial.types";
import type { ProductoBase } from "@/features/productos/productos.types";
import type { ProductType } from "../requerimientos/RequerimientoStepProducto";

const TIPOS = [
  { id: "bag", titulo: "Bolsas", icon: ShoppingBag },
  { id: "roll", titulo: "Bobinas", icon: Layers3 },
] as const;

export default function CatalogoOfertaModal({
  open,
  product,
  onProductType,
  onClose,
  onAdd,
  onCreate,
  onUsarBase,
  versionsInCart,
}: {
  open: boolean;
  product: ProductType;
  onProductType: (type: ProductType) => void;
  onClose: () => void;
  onAdd: (product: ProductoBusquedaResultado) => void;
  onCreate: () => void;
  onUsarBase: (base: ProductoBase) => void;
  versionsInCart: number[];
}) {
  if (!open) return null;

  // Abre directo en bolsas, o en el último tipo que se estuvo viendo.
  const tipo = product === "roll" ? "roll" : "bag";

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-2 sm:p-5">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="catalogo-oferta-titulo"
        className="flex h-[94dvh] max-h-[900px] w-full max-w-7xl flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-2xl"
      >
        <header className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 id="catalogo-oferta-titulo" className="font-semibold text-slate-900">
              Agregar producto
            </h2>
            <p className="mt-1 hidden text-xs text-slate-500 sm:block">
              Añade uno que ya existe, úsalo de base para cambiarle algo o crea uno desde cero.
            </p>
          </div>

          <div role="group" aria-label="Tipo de producto" className="ml-auto mr-3 inline-flex rounded-lg bg-slate-100 p-1">
            {TIPOS.map(({ id, titulo, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={tipo === id}
                onClick={() => onProductType(id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${tipo === id ? "bg-white text-blue-700 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
              >
                <Icon className="hidden h-4 w-4 sm:block" /> {titulo}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="shrink-0 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="min-h-0 flex-1">
          <RequerimientoStepBusquedaProducto
            // Cada tipo de producto empieza con sus propios filtros.
            key={tipo}
            product={tipo}
            onAddToCart={(item) => { onAdd(item); onClose(); }}
            versionesEnCarrito={versionsInCart}
            onCreateNew={onCreate}
            onUsarBase={({ producto_id, producto_codigo, producto_nombre, material_cotizador }) => onUsarBase({ id: producto_id, codigo: producto_codigo, nombre: producto_nombre, material_cotizador })}
          />
        </div>
      </section>
    </div>
  );
}
