import { useState } from "react";
import { Link } from "react-router-dom";
import { Building2, Plus, Trash2, UserRound, X } from "lucide-react";
import { useCreateCuentaCRM, useCuentasComerciales } from "../comercial.hooks";
import { clienteConDocumento, clientesParecidos } from "../clientes.model";
import { CampoComplemento, CampoCorreo, CampoDocumento, CampoTelefono } from "./CamposContacto";
import SelectorUbicacion, { CampoCiudad } from "./MapaUbicacion";
import { errorUbicacion, primerError, textoDocumento } from "../utils/datosContacto";
import { DEPARTAMENTOS } from "../utils/mapa";
import { getClientName } from "../utils/comercial.formatters";
import type {
  CuentaComercial,
  CuentaComercialCreate,
  ContactoCRMInicial,
  DepartamentoBolivia,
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
  const { data: clientes = [] } = useCuentasComerciales();
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const [cuenta, setCuenta] = useState<CuentaComercialCreate>({ tipo_persona: "juridica", documento_identidad: "nit", numero_documento: "", complemento_documento: "", nombres: "", apellido_paterno: "", apellido_materno: "", razon_social: "", nombre_comercial: "", alias: "", etapa_crm: "contacto", estado: "prospecto", tipo_relacion: "cliente", fecha_alta: new Date().toISOString(), telefono: "", correo: "", direccion: "" });
  const [contactos, setContactos] = useState<ContactoCRMInicial[]>([]);
  const [apellidosTexto, setApellidosTexto] = useState<string[]>([]);
  const [revisarUbicaciones, setRevisarUbicaciones] = useState(false);
  const [ubicaciones, setUbicaciones] = useState<UbicacionCRMInicial[]>([]);
  if (!open) return null;
  const updateCuenta = <K extends keyof CuentaComercialCreate>(key: K, value: CuentaComercialCreate[K]) => { setError(""); setCuenta(current => ({ ...current, [key]: value })); };
  const esPersona = cuenta.tipo_persona === "natural";
  const cambiarTipo = (tipo: CuentaComercialCreate["tipo_persona"]) => {
    setError("");
    setCuenta(current => ({ ...current, tipo_persona: tipo, documento_identidad: tipo === "natural" ? "ci" : "nit", complemento_documento: "" }));
  };
  const repetido = clienteConDocumento(clientes, cuenta);
  const nombrePersona = [cuenta.nombres, cuenta.apellido_paterno, cuenta.apellido_materno].filter(Boolean).join(" ");
  const parecidos = clientesParecidos(
    clientes,
    // Con un solo nombre de pila habría demasiadas coincidencias.
    esPersona ? [cuenta.apellido_paterno && nombrePersona, cuenta.alias] : [cuenta.nombre_comercial, cuenta.razon_social, cuenta.alias],
  ).filter(cliente => cliente.id !== repetido?.id);
  const errorDatos = () => {
    if (esPersona ? !cuenta.nombres?.trim() : !cuenta.nombre_comercial?.trim()) return esPersona ? "Ingresa los nombres del cliente." : "Ingresa el nombre comercial.";
    if (repetido) return `Ya existe un cliente con este documento: ${getClientName(repetido)}.`;
    return primerError({ numero_documento: cuenta.numero_documento });
  };
  const submit = async () => {
    setError("");
    const errorPersona = errorPersonas(contactos);
    if (errorPersona) { setError(errorPersona); setStep(2); return; }
    const incompleta = ubicaciones.findIndex(site => errorUbicacion(site));
    if (incompleta >= 0) {
      setError(`Dirección ${incompleta + 1}: ${errorUbicacion(ubicaciones[incompleta])}`);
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

      // Lo escrito antes de cambiar entre empresa y persona no se guarda.
      const sobrante = esPersona ? { nombre_comercial: "", razon_social: "" } : { nombres: "", apellido_paterno: "", apellido_materno: "" };
      const result = await create.mutateAsync({
        cuenta: { ...cuenta, ...sobrante },
        contactos: contactosPayload,
        ubicaciones,
      });
      onSuccess(result.cuenta.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar el cliente. Revisa los datos e inténtalo nuevamente.");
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
          <fieldset className="sm:col-span-2">
            <legend className={labelClass}>¿Qué tipo de cliente es?</legend>
            <div className="grid grid-cols-2 gap-3">
              {([["juridica", "Empresa", Building2], ["natural", "Persona", UserRound]] as const).map(([tipo, nombre, Icono]) => <label key={tipo} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-semibold ${cuenta.tipo_persona === tipo ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground hover:bg-secondary"}`}>
                <input type="radio" name="tipo-cliente" className="accent-primary" checked={cuenta.tipo_persona === tipo} onChange={() => cambiarTipo(tipo)} /><Icono className="h-4 w-4" />{nombre}
              </label>)}
            </div>
          </fieldset>
          {esPersona ? <>
            <Field label="Nombres *"><input key="nombres" autoFocus className={inputClass} value={cuenta.nombres ?? ""} onChange={e => updateCuenta("nombres", e.target.value)} /></Field>
            <Field label="Apellido paterno"><input className={inputClass} value={cuenta.apellido_paterno ?? ""} onChange={e => updateCuenta("apellido_paterno", e.target.value)} /></Field>
            <Field label="Apellido materno"><input className={inputClass} value={cuenta.apellido_materno ?? ""} onChange={e => updateCuenta("apellido_materno", e.target.value)} /></Field>
          </> : <>
            <Field label="Nombre comercial *"><input key="comercial" autoFocus className={inputClass} value={cuenta.nombre_comercial ?? ""} onChange={e => updateCuenta("nombre_comercial", e.target.value)} /></Field>
            <Field label="Razón social"><input className={inputClass} value={cuenta.razon_social ?? ""} onChange={e => updateCuenta("razon_social", e.target.value)} /></Field>
          </>}
          <Field label="Alias"><input className={inputClass} placeholder="Cómo lo conocen en la empresa" value={cuenta.alias ?? ""} onChange={e => updateCuenta("alias", e.target.value)} /></Field>
          {parecidos.length > 0 && <div role="status" className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-foreground sm:col-span-2">
            <p className="font-semibold">¿Ya está registrado? {parecidos.length === 1 ? "Hay un cliente con un nombre parecido:" : "Hay clientes con un nombre parecido:"}</p>
            {parecidos.slice(0, 3).map(cliente => <AvisoCliente key={cliente.id} cliente={cliente} />)}
            <p className="text-muted-foreground">Si es otro cliente, continúa con el registro.</p>
          </div>}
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
            <div className="min-w-0 flex-1"><CampoDocumento etiqueta="Número de documento" ayuda="Opcional antes del primer pedido. Hasta 12 números." value={cuenta.numero_documento ?? ""} onChange={valor => updateCuenta("numero_documento", valor)} claseEtiqueta={labelClass} claseControl={inputClass} />{repetido && <AvisoCliente cliente={repetido} bloquea />}</div>
            {cuenta.documento_identidad === "ci" && <div className="w-28 shrink-0"><CampoComplemento value={cuenta.complemento_documento ?? ""} onChange={valor => updateCuenta("complemento_documento", valor)} claseEtiqueta={labelClass} claseControl={inputClass} /></div>}
          </div>
        </div>}
        {step === 2 && <div className="space-y-4"><p className="text-sm text-muted-foreground">Personas con las que se habla en este cliente. Es opcional; la principal es la que se ve en la lista.</p>{(contactos.length === 0 || cuenta.telefono || cuenta.correo) && <section className="rounded-xl border border-border p-4">
          <h3 className="text-sm font-semibold text-foreground">{esPersona ? "Datos generales del cliente" : "Datos generales de la empresa"}</h3>
          <p className="mb-3 mt-1 text-xs text-muted-foreground">Se usan para comunicarse mientras no haya una persona de contacto.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <CampoTelefono etiqueta="Teléfono general" value={cuenta.telefono ?? ""} onChange={valor => updateCuenta("telefono", valor)} claseEtiqueta={labelClass} claseControl={inputClass} />
            <CampoCorreo etiqueta="Correo general" value={cuenta.correo ?? ""} onChange={valor => updateCuenta("correo", valor)} claseEtiqueta={labelClass} claseControl={inputClass} />
          </div>
        </section>}{contactos.map((person, i) => <article key={i} className="rounded-xl border border-border p-4"><div className="mb-3 flex items-center justify-between"><span className="text-sm font-semibold text-foreground">Persona {i + 1}</span><div className="flex items-center gap-3"><label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="radio" checked={person.es_principal} onChange={() => changeContact(i, { es_principal: true })} />Principal</label><button type="button" onClick={() => {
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
        {step === 3 && <div className="space-y-4"><div><h3 className="text-sm font-semibold text-foreground">Direcciones de entrega</h3><p className="mt-1 text-sm text-muted-foreground">Son opcionales; puedes agregarlas ahora o desde la ficha del cliente.</p></div>{ubicaciones.map((site, i) => <article key={i} className="rounded-xl border border-border p-4"><div className="mb-3 flex items-center justify-between"><span className="text-sm font-semibold">Dirección {i + 1}</span><div className="flex items-center gap-3"><label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="radio" checked={site.principal} onChange={() => changeLocation(i, { principal: true })} />Principal</label><button type="button" onClick={() => setUbicaciones(items => items.filter((_, index) => index !== i))} aria-label="Quitar dirección" className="rounded p-1 text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button></div></div><div className="mb-4"><SelectorUbicacion value={site} onChange={cambios => changeLocation(i, cambios)} /></div><div className="grid gap-3 sm:grid-cols-2"><Field label="Alias del lugar *" error={revisarUbicaciones && !site.alias.trim() ? "Escribe cómo identificas este lugar." : ""}><input id={`alias-ubicacion-${i}`} placeholder="Ej. Planta, Oficina, Almacén" className={inputClass} value={site.alias} onChange={e => changeLocation(i, { alias: e.target.value })} /></Field><Field label="Departamento *" error={revisarUbicaciones && !site.departamento ? "Selecciona el departamento." : ""}><select id={`departamento-ubicacion-${i}`} className={inputClass} value={site.departamento} onChange={e => changeLocation(i, { departamento: e.target.value as DepartamentoBolivia })}><option value="">Seleccionar departamento</option>{DEPARTAMENTOS.map(({ codigo, nombre }) => <option key={codigo} value={codigo}>{nombre}</option>)}</select></Field><Field label="Ciudad"><CampoCiudad className={inputClass} value={site} onChange={cambios => changeLocation(i, cambios)} /></Field><Field label="Dirección"><input className={inputClass} value={site.direccion} onChange={e => changeLocation(i, { direccion: e.target.value })} /></Field></div></article>)}<button type="button" onClick={() => setUbicaciones(items => [...items, { ...emptyLocation(), principal: items.length === 0 }])} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-primary"><Plus className="h-4 w-4" />Agregar dirección</button></div>}
      </div>
      <footer className="flex justify-end gap-2 border-t border-border px-5 py-4 sm:px-6"><button type="button" onClick={step === 1 ? onClose : () => { setError(""); setStep(s => s - 1); }} className="rounded-lg border border-border px-4 py-2.5 text-sm font-semibold text-foreground">{step === 1 ? "Cancelar" : "Atrás"}</button>{step < 3 ? <button type="button" onClick={() => { setError(""); const errorPaso = step === 1 ? errorDatos() : primerError({ telefono: cuenta.telefono, correo: cuenta.correo }) || errorPersonas(contactos); if (errorPaso) { setError(errorPaso); return; } setStep(s => s + 1); }} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">Siguiente →</button> : <button type="button" onClick={submit} disabled={create.isPending} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">{create.isPending ? "Guardando…" : "Crear cliente"}</button>}</footer>
    </section>
  </div>;
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) { return <div className="min-w-0"><label className="block"><span className={labelClass}>{label}</span>{children}</label>{error && <p className="mt-1 text-xs text-destructive">{error}</p>}</div>; }

function AvisoCliente({ cliente, bloquea = false }: { cliente: CuentaComercial; bloquea?: boolean }) {
  const detalle = [
    textoDocumento(cliente),
    cliente.ejecutivo_nombre ? `a cargo de ${cliente.ejecutivo_nombre}` : "sin ejecutiva asignada",
    cliente.estado === "inactivo" && "inactivo",
  ].filter(Boolean).join(" · ");
  return <p className={`text-xs ${bloquea ? "mt-1 text-destructive" : "text-foreground"}`}>
    {bloquea && "Este documento ya es de "}<strong>{getClientName(cliente)}</strong> · {detalle}. <Link to={`/clientes/${cliente.id}`} className="font-semibold underline underline-offset-2">Abrir ficha</Link>
  </p>;
}
