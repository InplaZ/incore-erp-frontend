import { useState } from "react";
import { Building2, Plus, Trash2, X } from "lucide-react";
import { useCreateCuentaCRM } from "../comercial.hooks";
import { CampoComplemento, CampoCorreo, CampoDocumento, CampoTelefono } from "./CamposContacto";
import SelectorUbicacion, { CampoCiudad } from "./MapaUbicacion";
import { errorUbicacion, primerError } from "../utils/datosContacto";
import { DEPARTAMENTOS } from "../utils/mapa";
import type {
  CuentaComercialCreate,
  ContactoCRMInicial,
  DepartamentoBolivia,
  EtapaCRM,
  UbicacionCRMInicial,
} from "../comercial.types";

const inputClass = "w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";
const labelClass = "mb-1.5 block text-xs font-semibold text-muted-foreground";
const emptyContact = (): ContactoCRMInicial => ({ nombres: "", apellido_paterno: "", apellido_materno: "", cargo: "", area: "", telefono: "", correo: "", direccion: "", es_principal: true });
const emptyLocation = (): UbicacionCRMInicial => ({ alias: "", departamento: "" as DepartamentoBolivia, ciudad: "", direccion: "", latitud: null, longitud: null, principal: true });

function errorPersonas(personas: ContactoCRMInicial[]): string {
  if (personas.some(persona => !persona.nombres.trim())) return "Completa el nombre de cada persona agregada.";
  for (const [index, persona] of personas.entries()) {
    const error = primerError({ telefono: persona.telefono, correo: persona.correo });
    if (error) return `Persona ${index + 1}: ${error}`;
  }
  return "";
}

export default function NuevaCuentaComercialWizard({ open, onClose, onSuccess }: { open: boolean; onClose: () => void; onSuccess: (id: number) => void }) {
  const create = useCreateCuentaCRM();
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const [cuenta, setCuenta] = useState<CuentaComercialCreate>({ tipo_persona: "juridica", documento_identidad: "nit", numero_documento: "", complemento_documento: "", nombres: "", apellido_paterno: "", apellido_materno: "", razon_social: "", nombre_comercial: "", alias: "", etapa_crm: "contacto", estado: "prospecto", tipo_relacion: "cliente", fecha_alta: new Date().toISOString(), telefono: "", correo: "", direccion: "" });
  const [contactos, setContactos] = useState<ContactoCRMInicial[]>([]);
  const [apellidosTexto, setApellidosTexto] = useState<string[]>([]);
  const [revisarUbicaciones, setRevisarUbicaciones] = useState(false);
  const [ubicaciones, setUbicaciones] = useState<UbicacionCRMInicial[]>([]);
  if (!open) return null;
  const updateCuenta = <K extends keyof CuentaComercialCreate>(key: K, value: CuentaComercialCreate[K]) => { setError(""); setCuenta(current => ({ ...current, [key]: value })); };
  const submit = async () => {
    setError("");
    const errorPersona = errorPersonas(contactos);
    if (errorPersona) { setError(errorPersona); setStep(2); return; }
    const incompleta = ubicaciones.findIndex(site => errorUbicacion(site));
    if (incompleta >= 0) {
      setError(`Ubicación ${incompleta + 1}: ${errorUbicacion(ubicaciones[incompleta])}`);
      setRevisarUbicaciones(true);
      setStep(3);
      document.getElementById(`${ubicaciones[incompleta].alias.trim() ? "departamento" : "alias"}-ubicacion-${incompleta}`)?.focus();
      return;
    }
    try {
      const contactosPayload = contactos.map((persona, index) => {
        const textoApellidos =
          (apellidosTexto[index] ??
            [persona.apellido_paterno, persona.apellido_materno]
              .filter(Boolean)
              .join(" ")
          ).trim();

        const [paterno = "", ...resto] = textoApellidos.split(/\s+/);

        return {
          ...persona,
          apellido_paterno: paterno,
          apellido_materno: resto.join(" "),
        };
      });

      const result = await create.mutateAsync({
        cuenta,
        contactos: contactosPayload,
        ubicaciones,
      });
      onSuccess(result.cuenta.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar la cuenta. Revisa los datos e inténtalo nuevamente.");
    }
  };
  const changeContact = (index: number, patch: Partial<ContactoCRMInicial>) => { setError(""); setContactos(items => items.map((item, i) => ({ ...item, ...(i === index ? patch : {}), ...(patch.es_principal ? { es_principal: i === index } : {}) }))); };
  const changeLocation = (index: number, patch: Partial<UbicacionCRMInicial>) => { setError(""); setUbicaciones(items => items.map((item, i) => ({ ...item, ...(i === index ? patch : {}), ...(patch.principal ? { principal: i === index } : {}) }))); };

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-5">
    <section className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
      <header className="flex items-center justify-between border-b border-border px-5 py-5 sm:px-6">
        <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Building2 className="h-5 w-5" /></span><div><h2 className="mt-1 text-lg font-bold text-foreground">Nuevo cliente · {step}. {(["Información general", "Personas", "Direcciones"] as const)[step - 1]}</h2></div></div>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-lg p-2 text-muted-foreground hover:bg-secondary"><X className="h-5 w-5" /></button>
      </header>
      <nav aria-label="Pasos de creación" className="flex gap-2 px-5 pb-3 pt-4 sm:px-6">{["Información general", "Personas", "Direcciones"].map((name, i) => <span key={name} className={`rounded-full px-3 py-2 text-[11px] font-bold ${step === i + 1 ? "bg-primary/10 text-primary" : step > i + 1 ? "bg-emerald-500/10 text-emerald-700" : "bg-secondary text-muted-foreground"}`}>{i + 1}. {name}</span>)}</nav>
      {/* Fuera de la zona con desplazamiento: el aviso se ve siempre. */}
      {error && <p role="alert" className="mx-5 mt-4 rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive sm:mx-6">{error}</p>}
      <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
        {step === 1 && <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tipo de documento"><select className={inputClass} value={cuenta.documento_identidad ?? "nit"} onChange={e => {
            updateCuenta("documento_identidad", e.target.value as CuentaComercialCreate["documento_identidad"]);
            if (e.target.value !== "ci") updateCuenta("complemento_documento", "");
          }}>
            <option value="nit">NIT</option>
            <option value="ci">CI</option>
            <option value="ruce">RUCE</option>
            <option value="otro">OTRO</option>

          </select></Field>
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1"><CampoDocumento etiqueta="Número de documento" ayuda="Opcional antes del primer pedido. Hasta 12 números." value={cuenta.numero_documento ?? ""} onChange={valor => updateCuenta("numero_documento", valor)} claseEtiqueta={labelClass} claseControl={inputClass} /></div>
            {cuenta.documento_identidad === "ci" && <div className="w-28 shrink-0"><CampoComplemento value={cuenta.complemento_documento ?? ""} onChange={valor => updateCuenta("complemento_documento", valor)} claseEtiqueta={labelClass} claseControl={inputClass} /></div>}
          </div>
          <Field label="Nombre comercial *"><input autoFocus required className={inputClass} value={cuenta.nombre_comercial ?? ""} onChange={e => updateCuenta("nombre_comercial", e.target.value)} /></Field>
          <Field label="Razón social"><input className={inputClass} value={cuenta.razon_social ?? ""} onChange={e => updateCuenta("razon_social", e.target.value)} /></Field>
          <Field label="Alias"><input className={inputClass} value={cuenta.alias ?? ""} onChange={e => updateCuenta("alias", e.target.value)} /></Field>
          <Field label="Etapa"><select className={inputClass} value={cuenta.etapa_crm ?? "contacto"} onChange={e => updateCuenta("etapa_crm", e.target.value as EtapaCRM)}><option value="contacto">Contacto</option><option value="lead">Lead</option><option value="oportunidad">Oportunidad</option></select></Field>
          {cuenta.tipo_persona === "natural" && <><Field label="Nombres"><input className={inputClass} value={cuenta.nombres ?? ""} onChange={e => updateCuenta("nombres", e.target.value)} /></Field><Field label="Apellido paterno"><input className={inputClass} value={cuenta.apellido_paterno ?? ""} onChange={e => updateCuenta("apellido_paterno", e.target.value)} /></Field></>}
          <div className="sm:col-span-2 rounded-lg border border-primary/15 bg-primary/5 px-4 py-3 text-xs leading-5 text-muted-foreground">Se revisarán posibles coincidencias de empresa, documento y contactos. Las cuentas históricas conservan su estado comercial actual.</div>
        </div>}
        {step === 2 && <div className="space-y-4"><p className="text-sm text-muted-foreground">Añade interlocutores asociados a la cuenta. Esta sección es opcional y el contacto principal se utiliza como referencia en el listado.</p>{contactos.length === 0 && <div className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">No hay personas agregadas. Puedes continuar y añadirlas después.</div>}{contactos.map((person, i) => <article key={i} className="rounded-xl border border-border p-4"><div className="mb-3 flex items-center justify-between"><span className="text-sm font-semibold text-foreground">Persona {i + 1}</span><div className="flex items-center gap-3"><label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="radio" checked={person.es_principal} onChange={() => changeContact(i, { es_principal: true })} />Principal</label><button type="button" onClick={() => {
          setContactos(items => {
            const next = items.filter((_, index) => index !== i);

            if (!next.some(item => item.es_principal) && next.length) {
              next[0].es_principal = true;
            }

            return next;
          });

          setApellidosTexto(items =>
            items.filter((_, index) => index !== i)
          );
        }} aria-label="Quitar persona" className="rounded p-1 text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button></div></div><div className="grid gap-3 sm:grid-cols-2"><Field label="Nombres *"><input className={inputClass} value={person.nombres} onChange={e => changeContact(i, { nombres: e.target.value })} /></Field><Field label="Apellidos">
          <input
            className={inputClass}
            value={
              apellidosTexto[i] ??
              [person.apellido_paterno, person.apellido_materno]
                .filter(Boolean)
                .join(" ")
            }
            onChange={e =>
              setApellidosTexto(items => {
                const next = [...items];
                next[i] = e.target.value;
                return next;
              })
            }
          />
        </Field><Field label="Cargo"><input className={inputClass} value={person.cargo} onChange={e => changeContact(i, { cargo: e.target.value })} /></Field><Field label="Área"><input className={inputClass} value={person.area} onChange={e => changeContact(i, { area: e.target.value })} /></Field>
          <CampoTelefono etiqueta="Teléfono" value={person.telefono} onChange={telefono => changeContact(i, { telefono })} claseEtiqueta={labelClass} claseControl={inputClass} />
          <CampoCorreo etiqueta="Correo" value={person.correo} onChange={correo => changeContact(i, { correo })} claseEtiqueta={labelClass} claseControl={inputClass} />
        </div></article>)}<button type="button" onClick={() => {
          setContactos(items => [
            ...items,
            { ...emptyContact(), es_principal: items.length === 0 }
          ]);

          setApellidosTexto(items => [...items, ""]);
        }} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-primary"><Plus className="h-4 w-4" />Agregar persona</button></div>}
        {step === 3 && <div className="space-y-4"><div><h3 className="text-sm font-semibold text-foreground">Direcciones de entrega</h3><p className="mt-1 text-sm text-muted-foreground">Son opcionales; puedes agregarlas ahora o desde la ficha de la cuenta.</p></div>{ubicaciones.map((site, i) => <article key={i} className="rounded-xl border border-border p-4"><div className="mb-3 flex items-center justify-between"><span className="text-sm font-semibold">Ubicación {i + 1}</span><div className="flex items-center gap-3"><label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="radio" checked={site.principal} onChange={() => changeLocation(i, { principal: true })} />Principal</label><button type="button" onClick={() => setUbicaciones(items => items.filter((_, index) => index !== i))} aria-label="Quitar ubicación" className="rounded p-1 text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button></div></div><div className="mb-4"><SelectorUbicacion value={site} onChange={cambios => changeLocation(i, cambios)} /></div><div className="grid gap-3 sm:grid-cols-2"><Field label="Alias del lugar *" error={revisarUbicaciones && !site.alias.trim() ? "Escribe cómo identificas este lugar." : ""}><input id={`alias-ubicacion-${i}`} placeholder="Ej. Planta, Oficina, Almacén" className={inputClass} value={site.alias} onChange={e => changeLocation(i, { alias: e.target.value })} /></Field><Field label="Departamento *" error={revisarUbicaciones && !site.departamento ? "Selecciona el departamento." : ""}><select id={`departamento-ubicacion-${i}`} className={inputClass} value={site.departamento} onChange={e => changeLocation(i, { departamento: e.target.value as DepartamentoBolivia })}><option value="">Seleccionar departamento</option>{DEPARTAMENTOS.map(({ codigo, nombre }) => <option key={codigo} value={codigo}>{nombre}</option>)}</select></Field><Field label="Ciudad"><CampoCiudad className={inputClass} value={site} onChange={cambios => changeLocation(i, cambios)} /></Field><Field label="Dirección"><input className={inputClass} value={site.direccion} onChange={e => changeLocation(i, { direccion: e.target.value })} /></Field></div></article>)}<button type="button" onClick={() => setUbicaciones(items => [...items, { ...emptyLocation(), principal: items.length === 0 }])} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-primary"><Plus className="h-4 w-4" />Agregar dirección</button></div>}
      </div>
      <footer className="flex justify-end gap-2 border-t border-border px-5 py-4 sm:px-6"><button type="button" onClick={step === 1 ? onClose : () => { setError(""); setStep(s => s - 1); }} className="rounded-lg border border-border px-4 py-2.5 text-sm font-semibold text-foreground">{step === 1 ? "Cancelar" : "Atrás"}</button>{step < 3 ? <button type="button" onClick={() => { setError(""); if (step === 1 && !cuenta.nombre_comercial?.trim()) { setError("Ingresa el nombre comercial."); return; } const errorPaso = step === 1 ? primerError({ numero_documento: cuenta.numero_documento }) : errorPersonas(contactos); if (errorPaso) { setError(errorPaso); return; } setStep(s => s + 1); }} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">Siguiente →</button> : <button type="button" onClick={submit} disabled={create.isPending} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">{create.isPending ? "Guardando…" : "Crear cuenta"}</button>}</footer>
    </section>
  </div>;
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) { return <div className="min-w-0"><label className="block"><span className={labelClass}>{label}</span>{children}</label>{error && <p className="mt-1 text-xs text-destructive">{error}</p>}</div>; }
