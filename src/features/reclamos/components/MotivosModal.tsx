import { useState, type KeyboardEvent } from "react";
import { ChevronDown } from "lucide-react";

import VentanaActividad from "@/features/comercial/components/actividades/VentanaActividad";

import { useCambiarCategorias, useCategoriasReclamo } from "../reclamos.hooks";
import { DIRIGIDOS, erroresDe } from "../reclamos.model";
import type { CategoriaReclamo, DirigidoA } from "../reclamos.types";
import { Campo } from "./controles";
import { CONTROL, SECUNDARIO } from "./estilos";

const ENLACE = "shrink-0 text-xs font-medium text-muted-foreground hover:text-foreground hover:underline disabled:opacity-50";
const APAGADO = "text-muted-foreground line-through";

/** Categorías y motivos que se ofrecen al registrar. Se agregan y se desactivan; nada se elimina. */
export default function MotivosModal({ onClose }: { onClose: () => void }) {
  const { data: todas = [], isLoading, isError } = useCategoriasReclamo();
  const cambiar = useCambiarCategorias();
  const [dirigido, setDirigido] = useState<DirigidoA>("producto");
  const [abierta, setAbierta] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [investiga, setInvestiga] = useState<CategoriaReclamo["investiga"]>("ventas");

  /** Devuelve la categoría guardada, o null si falló: el error queda a la vista. */
  const guardar = async (llamada: Parameters<typeof cambiar.mutateAsync>[0]) => {
    setError("");
    try {
      return await cambiar.mutateAsync(llamada);
    } catch (fallo) {
      const { general, campos } = erroresDe(fallo);
      setError(campos.nombre ?? general);
      return null;
    }
  };
  const crearCategoria = async (nombre: string) => {
    const nueva = await guardar((api) => api.crear({ dirigido_a: dirigido, nombre, investiga: dirigido === "producto" ? "produccion" : investiga }));
    if (nueva) setAbierta(nueva.id);
    return nueva !== null;
  };

  return (
    <VentanaActividad titulo="Motivos de reclamo" descripcion="Lo que desactives deja de ofrecerse, pero los reclamos que ya lo usan lo conservan." cancelar="Cerrar" guardando={cambiar.isPending} error={error} onClose={onClose}>
      <div role="group" aria-label="Contra qué se reclama" className="grid grid-cols-2 gap-2">
        {(Object.keys(DIRIGIDOS) as DirigidoA[]).map((valor) => (
          <button key={valor} type="button" aria-pressed={dirigido === valor} onClick={() => setDirigido(valor)} className={`h-10 rounded-lg border px-3 text-sm font-medium text-foreground ${dirigido === valor ? "border-primary bg-primary/10" : "border-border hover:bg-secondary"}`}>{DIRIGIDOS[valor].nombre}</button>
        ))}
      </div>

      {isLoading && <p className="py-6 text-center text-sm text-muted-foreground">Cargando motivos…</p>}
      {isError && <p role="alert" className="py-6 text-center text-sm text-destructive">No se pudieron cargar los motivos.</p>}
      <ul className="divide-y divide-border rounded-lg border border-border empty:hidden">
        {todas.filter((item) => item.dirigido_a === dirigido).map((categoria) => {
          const activas = categoria.opciones.filter((opcion) => opcion.activa).length;
          return (
            <li key={categoria.id}>
              <div className="flex items-center gap-3 px-3 py-2.5">
                <button type="button" aria-expanded={abierta === categoria.id} onClick={() => setAbierta(abierta === categoria.id ? null : categoria.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm">
                  <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${abierta === categoria.id ? "" : "-rotate-90"}`} />
                  <span className="min-w-0">
                    <span className={`break-words font-semibold ${categoria.activa ? "text-foreground" : APAGADO}`}>{categoria.nombre}</span>
                    <span className="block text-xs text-muted-foreground">{categoria.activa ? `${activas} ${activas === 1 ? "motivo" : "motivos"} · Investiga ${categoria.investiga === "ventas" ? "Ventas" : "Producción"}` : "Desactivada"}</span>
                  </span>
                </button>
                <Alternar nombre={categoria.nombre} activa={categoria.activa} disabled={cambiar.isPending} onClick={() => void guardar((api) => api.activar(categoria.id, !categoria.activa))} />
              </div>
              {abierta === categoria.id && (
                <div className="space-y-3 border-t border-border bg-secondary/40 px-3 py-3 pl-9">
                  <ul className="space-y-2">
                    {categoria.opciones.map((opcion) => (
                      <li key={opcion.id} className="flex items-center justify-between gap-3 text-sm">
                        <span className={`min-w-0 break-words ${opcion.activa ? "text-foreground" : APAGADO}`}>{opcion.nombre}{!opcion.afecta_producto && <span className="ml-1.5 text-xs text-muted-foreground">(sin producto ni cantidad)</span>}</span>
                        <Alternar nombre={opcion.nombre} activa={opcion.activa} disabled={cambiar.isPending} onClick={() => void guardar((api) => api.activarOpcion(categoria.id, opcion.id, !opcion.activa))} />
                      </li>
                    ))}
                  </ul>
                  <Agregar id={`motivo-nuevo-${categoria.id}`} etiqueta="Agregar un motivo" maximo={80} casilla={dirigido === "producto" ? "Es por todo el pedido: no pide producto ni cantidad" : undefined} disabled={cambiar.isPending} onAgregar={async (nombre, marcada) => (await guardar((api) => api.crearOpcion(categoria.id, nombre, !marcada))) !== null} />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="space-y-3 border-t border-border pt-4">
        {dirigido === "persona" && (
          <Campo id="categoria-investiga" etiqueta="¿Quién investiga los reclamos de la nueva categoría?">
            <select id="categoria-investiga" value={investiga} onChange={(event) => setInvestiga(event.target.value as CategoriaReclamo["investiga"])} className={CONTROL}>
              <option value="ventas">Ventas (es por quien atiende al cliente)</option>
              <option value="produccion">Producción (es por otra persona)</option>
            </select>
          </Campo>
        )}
        <Agregar id="categoria-nueva" etiqueta="Agregar una categoría" maximo={60} disabled={cambiar.isPending} onAgregar={crearCategoria} />
      </div>
    </VentanaActividad>
  );
}

function Alternar({ nombre, activa, disabled, onClick }: { nombre: string; activa: boolean; disabled: boolean; onClick: () => void }) {
  const texto = activa ? "Desactivar" : "Activar";
  return <button type="button" aria-label={`${texto} ${nombre}`} disabled={disabled} onClick={onClick} className={ENLACE}>{texto}</button>;
}

/** Conserva lo escrito si no se pudo guardar. */
function Agregar({ id, etiqueta, maximo, casilla, disabled, onAgregar }: {
  id: string; etiqueta: string; maximo: number; casilla?: string; disabled: boolean; onAgregar: (nombre: string, marcada: boolean) => Promise<boolean>;
}) {
  const [marcada, setMarcada] = useState(false);
  const [nombre, setNombre] = useState("");
  const agregar = async () => {
    if (nombre.trim() && !disabled && await onAgregar(nombre.trim(), marcada)) {
      setNombre("");
      setMarcada(false);
    }
  };
  const conEnter = (event: KeyboardEvent) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    void agregar();
  };
  return (
    <Campo id={id} etiqueta={etiqueta}>
      <div className="flex gap-2">
        <input id={id} value={nombre} maxLength={maximo} onChange={(event) => setNombre(event.target.value)} onKeyDown={conEnter} className={CONTROL} />
        <button type="button" disabled={disabled || !nombre.trim()} onClick={() => void agregar()} className={SECUNDARIO}>Agregar</button>
      </div>
      {casilla && <label className="mt-2 flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={marcada} onChange={(event) => setMarcada(event.target.checked)} className="accent-primary" />{casilla}</label>}
    </Campo>
  );
}
