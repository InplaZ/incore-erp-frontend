import { useEffect, useState, type FormEvent } from "react";
import { Building2, CalendarDays, Check, LoaderCircle, Save, X } from "lucide-react";
import { useUpdateCuentaComercial } from "../comercial.hooks";
import { useEjecutivosComerciales } from "../comercial.hooks";
import type { CuentaComercial, CuentaComercialUpdate } from "../comercial.types";
import { CampoComplemento, CampoCorreo, CampoDocumento, CampoTelefono } from "./CamposContacto";
import { primerError } from "../utils/datosContacto";
import { ETAPAS } from "../clientes.model";
import { getClientName } from "../utils/comercial.formatters";
const control = "mt-1.5 w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15";
const label = "block text-sm font-medium text-foreground";

function datosIniciales(cuenta: CuentaComercial): CuentaComercialUpdate {
  return {
    documento_identidad: cuenta.documento_identidad,
    numero_documento: cuenta.numero_documento,
    complemento_documento: cuenta.complemento_documento ?? "",
    nombre_comercial: cuenta.nombre_comercial,
    razon_social: cuenta.razon_social,
    alias: cuenta.alias,
    estado: cuenta.estado,
    etapa_crm: cuenta.etapa_crm,
    nombres: cuenta.nombres,
    apellido_paterno: cuenta.apellido_paterno,
    apellido_materno: cuenta.apellido_materno,
    telefono: cuenta.telefono,
    correo: cuenta.correo,
    direccion: cuenta.direccion,
    ejecutivo_asignado: cuenta.ejecutivo_asignado ?? null,
    codigo_cliente: cuenta.codigo_cliente ?? null,
  };
}

const Grupo = ({ children }: { children: string }) => (
  <h3 className="col-span-full border-b border-border pb-2 text-sm font-semibold text-foreground [&:not(:first-child)]:mt-3">{children}</h3>
);

export default function FichaGeneralEditable({ cuenta, onCerrar, onGuardado }: { cuenta: CuentaComercial; onCerrar: () => void; onGuardado: () => void }) {
  const update = useUpdateCuentaComercial();
  const [form, setForm] = useState<CuentaComercialUpdate>(() => datosIniciales(cuenta));
  const [guardado, setGuardado] = useState(false);
  const [error, setError] = useState("");
  const { data: ejecutivos = [], isLoading: cargandoEjecutivos } =
    useEjecutivosComerciales();

  useEffect(() => {
    setForm(datosIniciales(cuenta));
    setGuardado(false);
  }, [cuenta]);

  const set = <K extends keyof CuentaComercialUpdate>(key: K, value: CuentaComercialUpdate[K]) => {
    setForm(current => ({ ...current, [key]: value }));
    setGuardado(false);
    setError("");
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const errorDatos = primerError(form, cuenta);
    if (errorDatos) {
      setError(errorDatos);
      return;
    }

    try {
      await update.mutateAsync({ id: cuenta.id, data: form });

      onGuardado();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudieron actualizar los datos.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-5">
    <section role="dialog" aria-modal="true" aria-labelledby="titulo-ficha" className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
      <header className="flex items-start justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Building2 className="h-4 w-4" /></span>
          <div>
            <h2 id="titulo-ficha" className="text-base font-semibold text-foreground">Datos del cliente · {getClientName(cuenta)}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{cuenta.puede_editar
              ? "Modifica lo que necesites y presiona «Guardar datos»."
              : cuenta.ejecutivo_asignado
                ? `Solo consulta. Este cliente lo gestiona ${cuenta.ejecutivo_nombre || "otro ejecutivo"}.`
                : "Solo consulta. Un ejecutivo comercial puede editar este cliente."}</p>
          </div>
        </div>
        <button type="button" onClick={onCerrar} aria-label="Cerrar" className="rounded-lg p-2 text-muted-foreground hover:bg-secondary"><X className="h-5 w-5" /></button>
      </header>
      {error && <p role="alert" className="mx-5 mt-4 rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive sm:mx-6">{error}</p>}
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto">
        <fieldset disabled={!cuenta.puede_editar} className="grid gap-x-4 gap-y-4 p-5 disabled:opacity-80 sm:grid-cols-2 lg:grid-cols-3 sm:p-6">
          <Grupo>Identificación</Grupo>
          <label className={label}>Tipo de cliente<input className={`${control} cursor-not-allowed border-border! bg-muted!`} value={cuenta.tipo_persona === "juridica" ? "Empresa" : "Persona"} readOnly /></label>
          <label className={label}>Tipo de documento<select className={control} value={form.documento_identidad ?? ""} onChange={e => {
            set("documento_identidad", (e.target.value || null) as CuentaComercialUpdate["documento_identidad"]);
            if (e.target.value !== "ci") set("complemento_documento", "");
          }}><option value="">Sin documento</option><option value="nit">NIT</option><option value="ci">CI</option><option value="ruce">RUCE</option><option value="otro">OTRO</option></select></label>
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1"><CampoDocumento etiqueta="Número de documento" original={cuenta.numero_documento} value={form.numero_documento ?? ""} onChange={valor => set("numero_documento", valor)} claseEtiqueta={label} claseControl={control} /></div>
            {form.documento_identidad === "ci" && <div className="w-28 shrink-0"><CampoComplemento value={form.complemento_documento ?? ""} onChange={valor => set("complemento_documento", valor)} claseEtiqueta={label} claseControl={control} /></div>}
          </div>
          {cuenta.tipo_persona === "natural" && <>
            <label className={label}>Nombres<input required className={control} maxLength={150} value={form.nombres ?? ""} onChange={e => set("nombres", e.target.value)} /></label>
            <label className={label}>Apellido paterno<input className={control} maxLength={100} value={form.apellido_paterno ?? ""} onChange={e => set("apellido_paterno", e.target.value)} /></label>
            <label className={label}>Apellido materno<input className={control} maxLength={100} value={form.apellido_materno ?? ""} onChange={e => set("apellido_materno", e.target.value)} /></label>
          </>}
          <label className={label}>Nombre comercial<input className={control} maxLength={200} value={form.nombre_comercial ?? ""} onChange={e => set("nombre_comercial", e.target.value)} /></label>
          <label className={label}>Razón social<input className={control} maxLength={200} value={form.razon_social ?? ""} onChange={e => set("razon_social", e.target.value)} /></label>
          <label className={label}>Alias<input className={control} maxLength={100} value={form.alias ?? ""} onChange={e => set("alias", e.target.value)} /></label>
          <Grupo>Contacto</Grupo>
          <CampoTelefono etiqueta="Teléfono general" original={cuenta.telefono} value={form.telefono ?? ""} onChange={valor => set("telefono", valor)} claseEtiqueta={label} claseControl={control} />
          <CampoCorreo etiqueta="Correo general" original={cuenta.correo} value={form.correo ?? ""} onChange={valor => set("correo", valor)} claseEtiqueta={label} claseControl={control} />
          <label className={`${label} sm:col-span-2 lg:col-span-1`}>Dirección general<input className={control} maxLength={300} value={form.direccion ?? ""} onChange={e => set("direccion", e.target.value)} /><span className="mt-1 block text-xs font-normal text-muted-foreground">Si la dejas vacía, se usa la dirección de entrega principal.</span></label>
          <Grupo>Gestión comercial</Grupo>
          <label className={label}>
            Ejecutivo comercial
            <select
              id="ejecutivo-asignado"
              className={control}
              value={form.ejecutivo_asignado ?? ""}
              onChange={e =>
                set(
                  "ejecutivo_asignado",
                  e.target.value ? Number(e.target.value) : null
                )
              }
              disabled={cargandoEjecutivos}
            >
              <option value="">
                Sin ejecutivo asignado
              </option>

              {ejecutivos.map(ejecutivo => (
                <option key={ejecutivo.id} value={ejecutivo.id}>
                  {`${ejecutivo.first_name} ${ejecutivo.last_name}`.trim() || ejecutivo.username}
                </option>
              ))}
            </select>
            {!form.ejecutivo_asignado && <span className="mt-1 block text-[11px] font-semibold text-amber-700 dark:text-amber-400">Este cliente no tiene ejecutiva. Elige una y guarda los datos.</span>}
          </label>
          <label className={label}>
            Etapa
            <select
              className={control}
              value={form.etapa_crm ?? ""}
              onChange={e =>
                set("etapa_crm", e.target.value as CuentaComercialUpdate["etapa_crm"])
              }
            >
              {ETAPAS.map(({ valor, nombre }) => <option key={valor} value={valor}>{nombre}</option>)}
            </select>
            <span className="mt-1 block text-xs font-normal text-muted-foreground">
              Avanza sola con la primera oferta y el primer pedido.
            </span>
          </label>
          <label className={label}>
            Código de cliente
            <input
              className={control}
              type="number"
              min="1"
              step="1"
              value={form.codigo_cliente ?? ""}
              onChange={e =>
                set(
                  "codigo_cliente",
                  e.target.value === "" ? null : Number(e.target.value)
                )
              }
              placeholder="Ej. 1010"
            />
            <span className="mt-1 block text-xs font-normal text-muted-foreground">
              Código asignado por el sistema de ventas de INPLAZ.
            </span>
          </label>
          <p className="col-span-full flex items-center text-xs text-muted-foreground"><CalendarDays className="mr-2 h-4 w-4 shrink-0" />Alta registrada: {new Date(cuenta.fecha_alta).toLocaleDateString("es-BO")}</p>
        </fieldset>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            {guardado && <span role="status" className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700"><Check className="h-4 w-4" />Guardado</span>}
            <button type="button" onClick={onCerrar} className="rounded-lg border border-border px-4 py-2.5 text-sm font-semibold text-foreground">{cuenta.puede_editar ? "Cancelar" : "Cerrar"}</button>
            {cuenta.puede_editar && <button type="submit" disabled={update.isPending} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60">
              {update.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {update.isPending ? "Guardando…" : "Guardar datos"}
            </button>}
          </div>
        </div>
      </form>
    </section>
    </div>
  );
}

