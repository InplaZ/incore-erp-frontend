import { useState } from "react";
import { MapPin, Plus, Pencil, Trash2, X, Save } from "lucide-react";
import { useCreateUbicacionCuentaComercial, useDesactivarUbicacionCuentaComercial, useUbicacionesCuentaComercial, useUpdateUbicacionCuentaComercial } from "../comercial.hooks";
import SelectorUbicacion, { CampoCiudad, EnlaceGoogleMaps, Mapa, ModalMapa } from "./MapaUbicacion";
import TablaCliente from "./TablaCliente";
import { errorUbicacion } from "../utils/datosContacto";
import { DEPARTAMENTOS, aPunto } from "../utils/mapa";
import type { DepartamentoBolivia, UbicacionCuentaComercial, UbicacionCuentaComercialCreate } from "../comercial.types";

const blank = (cuenta: number): UbicacionCuentaComercialCreate => ({ cuenta_comercial: cuenta, alias: "", departamento: "" as DepartamentoBolivia, ciudad: "", direccion: "", latitud: null, longitud: null, principal: false, activo: true });
const field = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground";

const accion = "shrink-0 rounded-lg p-2 text-muted-foreground hover:bg-secondary";
const textoDireccion = (row: UbicacionCuentaComercial) =>
  [row.direccion, row.ciudad, DEPARTAMENTOS.find(({ codigo }) => codigo === row.departamento)?.nombre].filter(Boolean).join(" · ");

/** El mapa se abre a pedido para no cargar uno por cada sucursal. */
function PuntoUbicacion({ row }: { row: UbicacionCuentaComercial }) {
  const [abierto, setAbierto] = useState(false);
  const punto = aPunto(row.latitud, row.longitud);
  if (!punto) return null;
  return <><button type="button" onClick={() => setAbierto(true)} title="Ver mapa" aria-label="Ver mapa" className={accion}><MapPin className="h-4 w-4" /></button>{abierto && <ModalMapa titulo={row.alias} onCerrar={() => setAbierto(false)} pie={<><p className="min-w-0 flex-1 text-xs text-muted-foreground">{[row.direccion, row.ciudad].filter(Boolean).join(" · ")}</p><EnlaceGoogleMaps punto={punto} /></>}><Mapa punto={punto} departamento={row.departamento} /></ModalMapa>}</>;
}

export default function UbicacionesComercialesSection({ cuentaComercialId, puedeEditar, crearAlAbrir = false }: { cuentaComercialId: number; puedeEditar: boolean; crearAlAbrir?: boolean }) {
  const { data: rows = [], isLoading, isError } = useUbicacionesCuentaComercial(cuentaComercialId, true);
  // La principal queda siempre primero y las inactivas al final.
  const ordenadas = [...rows].sort((a, b) => Number(b.activo) - Number(a.activo) || Number(b.principal) - Number(a.principal) || a.alias.localeCompare(b.alias, "es", { numeric: true }));
  const create = useCreateUbicacionCuentaComercial();
  const update = useUpdateUbicacionCuentaComercial();
  const deactivate = useDesactivarUbicacionCuentaComercial();
  const [abierto, setAbierto] = useState(crearAlAbrir);
  const [editing, setEditing] = useState<number | null>(null);
  const [form, setForm] = useState<UbicacionCuentaComercialCreate>(() => blank(cuentaComercialId));
  const [error, setError] = useState("");
  const busy = create.isPending || update.isPending;
  const startCreate = () => { setForm(blank(cuentaComercialId)); setEditing(null); setError(""); setAbierto(true); };
  const cerrar = () => setAbierto(false);
  const startEdit = (row: UbicacionCuentaComercial) => { setForm({ cuenta_comercial: cuentaComercialId, alias: row.alias, departamento: row.departamento, ciudad: row.ciudad, direccion: row.direccion, latitud: row.latitud, longitud: row.longitud, principal: row.principal, activo: row.activo }); setEditing(row.id); setError(""); setAbierto(true); };
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setError("");
    const faltante = errorUbicacion(form);
    if (faltante) { setError(faltante); return; }
    try { if (editing) await update.mutateAsync({ id: editing, data: form }); else await create.mutateAsync(form); cerrar(); }
    catch { setError("No se pudo guardar la dirección. Revisa los datos e inténtalo nuevamente."); }
  };
  return <section className="rounded-xl border border-border bg-card">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-5"><div><h2 className="text-base font-semibold text-foreground">Direcciones de entrega</h2><p className="mt-1 text-sm text-muted-foreground">Dónde recibe sus pedidos este cliente.</p></div>{puedeEditar && <button type="button" onClick={startCreate} className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground"><Plus className="h-4 w-4" />Agregar dirección</button>}</header>
    {isLoading ? <p className="px-6 py-8 text-sm text-muted-foreground">Cargando direcciones…</p> : isError ? <p role="alert" className="px-6 py-8 text-sm text-destructive">No se pudieron cargar las direcciones.</p> : rows.length === 0 ? <p className="px-6 py-8 text-center text-sm text-muted-foreground">Todavía no hay direcciones registradas.</p> : <TablaCliente
      columnas={["Lugar", "Dirección", ""]}
      items={ordenadas}
      porPagina={8}
      placeholder="Buscar dirección"
      textoBusqueda={row => [row.alias, textoDireccion(row)].join(" ")}
      vacio={null}
      fila={row => <>
        <td className="px-4 py-3 align-middle"><p className="flex flex-wrap items-center gap-2 font-medium">{row.alias}{row.principal && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">Principal</span>}{!row.activo && <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">Inactiva</span>}</p></td>
        <td className="px-4 py-3 align-middle text-muted-foreground">{textoDireccion(row) || "Sin dirección detallada"}</td>
        <td className="px-4 py-3 text-right align-middle"><div className="flex justify-end [&_svg]:shrink-0"><PuntoUbicacion row={row} />{puedeEditar && <><button type="button" onClick={() => startEdit(row)} title="Editar dirección" aria-label="Editar dirección" className={accion}><Pencil className="h-4 w-4" /></button>{row.activo ? <button type="button" onClick={() => deactivate.mutate(row.id)} disabled={deactivate.isPending} title="Desactivar dirección" aria-label="Desactivar dirección" className={`${accion} hover:text-destructive`}><Trash2 className="h-4 w-4" /></button> : <button type="button" onClick={() => update.mutate({ id: row.id, data: { activo: true } })} title="Reactivar dirección" className="rounded-lg px-2 py-1 text-xs font-semibold text-primary">Reactivar</button>}</>}</div></td>
      </>}
    />}
    {abierto && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-5">
      <form onSubmit={save} role="dialog" aria-modal="true" aria-labelledby="titulo-direccion" className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4 sm:px-6"><h3 id="titulo-direccion" className="flex items-center gap-2 text-lg font-bold text-foreground"><MapPin className="h-5 w-5 text-primary" />{editing ? "Editar dirección" : "Nueva dirección"}</h3><button type="button" onClick={cerrar} aria-label="Cerrar formulario" className="rounded-lg p-2 text-muted-foreground hover:bg-secondary"><X className="h-5 w-5" /></button></div>
        {error && <p role="alert" className="mx-5 mt-4 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive sm:mx-6">{error}</p>}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6"><SelectorUbicacion value={form} onChange={cambios => setForm(f => ({ ...f, ...cambios }))} /><div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-muted-foreground">Alias del lugar *<input placeholder="Ej. Planta, Oficina, Almacén" className={`${field} mt-1 block`} value={form.alias} onChange={e => setForm(f => ({ ...f, alias: e.target.value }))} /></label><label className="text-xs font-semibold text-muted-foreground">Departamento *<select className={`${field} mt-1 block`} value={form.departamento} onChange={e => setForm(f => ({ ...f, departamento: e.target.value as DepartamentoBolivia }))}><option value="">Seleccionar departamento</option>{DEPARTAMENTOS.map(({ codigo, nombre }) => <option key={codigo} value={codigo}>{nombre}</option>)}</select></label><label className="text-xs font-semibold text-muted-foreground">Ciudad<CampoCiudad className={`${field} mt-1 block`} value={form} onChange={cambios => setForm(f => ({ ...f, ...cambios }))} /></label><label className="text-xs font-semibold text-muted-foreground">Dirección<input className={`${field} mt-1 block`} value={form.direccion} onChange={e => setForm(f => ({ ...f, direccion: e.target.value }))} /></label></div><label className="flex items-center gap-2 text-sm text-foreground"><input type="checkbox" checked={form.principal} onChange={e => setForm(f => ({ ...f, principal: e.target.checked }))} />Dirección principal</label></div>
        <div className="flex justify-end gap-2 border-t border-border px-5 py-4 sm:px-6"><button type="button" onClick={cerrar} disabled={busy} className="rounded-lg border border-border px-4 py-2.5 text-sm font-semibold text-foreground">Cancelar</button><button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"><Save className="h-4 w-4" />{busy ? "Guardando…" : "Guardar dirección"}</button></div>
      </form>
    </div>}
  </section>;
}
