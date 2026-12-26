import { useEffect, useMemo, useRef, useState } from "react";
import { Building2, Search, UserPlus, UserRound, X } from "lucide-react";

import { buscarClientes, coincide, ordenarClientes } from "../../clientes.model";
import type { ContactoComercial, CuentaComercial } from "../../comercial.types";
import { getClientName } from "../../utils/comercial.formatters";
import NuevaCuentaComercialWizard from "../NuevaCuentaComercialWizard";

const A_LA_VISTA = 100;

const nombreContacto = (contacto: ContactoComercial) =>
  [contacto.nombres, contacto.apellido_paterno, contacto.apellido_materno].filter(Boolean).join(" ").trim() || "Contacto sin nombre";

/** Activos, con el principal primero y el resto por nombre. */
const contactosDe = (cuenta: CuentaComercial) =>
  (cuenta.contactos ?? [])
    .filter((contacto) => contacto.activo)
    .sort((a, b) => Number(b.es_principal) - Number(a.es_principal) || nombreContacto(a).localeCompare(nombreContacto(b), "es"));

/** Personas que coinciden con lo escrito; ninguna si lo escrito ya es el nombre del cliente. */
function personasHalladas(cuenta: CuentaComercial, texto: string) {
  if (!texto.trim() || coincide([getClientName(cuenta), cuenta.razon_social, cuenta.alias], texto)) return [];
  return contactosDe(cuenta).filter((contacto) => coincide([nombreContacto(contacto), contacto.telefono, contacto.correo], texto));
}

interface NuevaOfertaModalProps {
  open: boolean;
  cuentas: CuentaComercial[];
  cuentaId: number | null;
  contactoId: number | null;
  onSelect: (cuentaId: number | null, contactoId: number | null) => void;
  onContinue: () => void;
  onCancel: () => void;
}

/** Primer paso de la oferta: el cliente a la izquierda y sus contactos a la derecha. */
export default function NuevaOfertaModal({ open, cuentas, cuentaId, contactoId, onSelect, onContinue, onCancel }: NuevaOfertaModalProps) {
  const [nuevoCliente, setNuevoCliente] = useState(false);
  const [buscar, setBuscar] = useState("");
  const lista = useRef<HTMLDivElement>(null);

  // Solo los clientes propios o sin ejecutivo asignado.
  const disponibles = useMemo(
    () => ordenarClientes(cuentas.filter((cuenta) => cuenta.estado !== "inactivo" && cuenta.puede_editar), "alfabetico"),
    [cuentas],
  );
  const encontrados = useMemo(() => buscarClientes(disponibles, buscar), [disponibles, buscar]);

  const cuentaActual = cuentas.find((cuenta) => cuenta.id === cuentaId && cuenta.estado !== "inactivo");
  const contactos = cuentaActual ? contactosDe(cuentaActual) : [];
  const contactoActual = contactos.find((contacto) => contacto.id === contactoId);
  const hallados = cuentaActual ? personasHalladas(cuentaActual, buscar) : [];

  // Un cliente que ya viene elegido, o recién creado, puede estar más abajo en la lista.
  useEffect(() => {
    if (open) lista.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView?.({ block: "nearest" });
  }, [open, cuentaActual?.id]);

  if (!open) return null;

  const elegirCuenta = (cuenta: CuentaComercial) => {
    if (cuenta.id === cuentaId) return;
    // Si se buscó a una persona, queda elegida junto con su empresa.
    const personas = personasHalladas(cuenta, buscar);
    onSelect(cuenta.id, personas.length === 1 ? personas[0].id : null);
  };

  const opcionContacto = (id: number | null, nombre: string, detalle: string, principal = false) => {
    const elegido = id === (contactoActual?.id ?? null);
    const resaltado = hallados.some((contacto) => contacto.id === id);
    return (
      <label
        key={id ?? "empresa"}
        className={`flex min-w-0 cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 focus-within:ring-2 focus-within:ring-primary/30 ${elegido ? "border-primary bg-primary/10" : resaltado ? "border-primary/50 hover:bg-muted" : "border-border hover:bg-muted"}`}
      >
        <input type="radio" name="contacto-nueva-oferta" checked={elegido} onChange={() => onSelect(cuentaId, id)} className="h-4 w-4 shrink-0 accent-primary" />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-sm font-medium" title={nombre}>{nombre}</span>
            {principal && <span className="shrink-0 rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">Principal</span>}
          </span>
          <span className="block truncate text-xs text-muted-foreground" title={detalle}>{detalle}</span>
        </span>
      </label>
    );
  };

  return (
    <>
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-3 sm:p-5">
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="nueva-oferta-titulo"
          onKeyDown={(event) => { if (event.key === "Escape") onCancel(); }}
          className="flex h-[85dvh] max-h-[640px] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
        >
          <header className="flex shrink-0 items-center justify-between border-b border-border px-5 py-4 sm:px-6">
            <div>
              <h2 id="nueva-oferta-titulo" className="font-semibold">Nueva oferta comercial</h2>
              <p className="text-xs text-muted-foreground">Elige el cliente y, si quieres, la persona con la que tratas.</p>
            </div>
            <button type="button" onClick={onCancel} aria-label="Cerrar" className="rounded-md p-1 text-muted-foreground hover:bg-muted">
              <X className="h-5 w-5" />
            </button>
          </header>

          <div className="flex shrink-0 gap-2 border-b border-border px-5 py-3 sm:px-6">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="buscar-cliente-nueva-oferta"
                type="search"
                autoFocus
                autoComplete="off"
                aria-label="Buscar cliente o contacto"
                value={buscar}
                onChange={(event) => setBuscar(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && buscar.trim() && encontrados[0]) { event.preventDefault(); elegirCuenta(encontrados[0]); }
                }}
                placeholder="Buscar por empresa, persona, teléfono o NIT…"
                className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm text-foreground"
              />
            </div>
            <button type="button" onClick={() => setNuevoCliente(true)} className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-primary/30 px-3 text-sm font-semibold text-primary hover:bg-primary/5">
              <UserPlus className="h-4 w-4" /> <span className="hidden sm:inline">Nuevo cliente</span><span className="sm:hidden">Nuevo</span>
            </button>
          </div>

          <div className="grid min-h-0 flex-1 grid-rows-2 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:grid-rows-1">
            <div ref={lista} role="group" aria-label="Clientes" className="min-h-0 overflow-y-auto border-b border-border p-2 md:border-b-0 md:border-r">
              {encontrados.slice(0, A_LA_VISTA).map((cuenta) => {
                const esEmpresa = cuenta.tipo_persona === "juridica";
                const elegida = cuenta.id === cuentaId;
                const personas = personasHalladas(cuenta, buscar);
                const total = contactosDe(cuenta).length;
                const nombre = getClientName(cuenta);
                const razon = cuenta.razon_social?.trim();
                const detalle = personas.length
                  ? `Contacto: ${personas.map(nombreContacto).join(", ")}`
                  : !esEmpresa ? "Persona natural" : razon && razon !== nombre ? razon : "Empresa";
                const Icono = esEmpresa ? Building2 : UserRound;
                return (
                  <button
                    key={cuenta.id}
                    type="button"
                    aria-pressed={elegida}
                    onClick={() => elegirCuenta(cuenta)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left ${elegida ? "bg-primary/10 text-primary" : "hover:bg-muted"}`}
                  >
                    <Icono className={`h-4 w-4 shrink-0 ${elegida ? "" : "text-muted-foreground"}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold" title={nombre}>{nombre}</span>
                      <span className="block truncate text-xs text-muted-foreground" title={detalle}>{detalle}</span>
                    </span>
                    {total > 0 && <span className="shrink-0 text-xs text-muted-foreground">{total} {total === 1 ? "contacto" : "contactos"}</span>}
                  </button>
                );
              })}
              {encontrados.length === 0 && (
                <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                  {buscar.trim()
                    ? "No se encontraron clientes tuyos con esos datos. Los de otros ejecutivos no aparecen aquí."
                    : "Todavía no tienes clientes. Crea el primero con «Nuevo cliente»."}
                </p>
              )}
              {encontrados.length > A_LA_VISTA && <p className="px-3 py-2 text-xs text-muted-foreground">Hay {encontrados.length - A_LA_VISTA} más: escribe para encontrarlos.</p>}
            </div>

            <div className="min-h-0 overflow-y-auto p-4 sm:px-5">
              {!cuentaActual ? (
                <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
                  <UserRound className="h-6 w-6" />
                  <p>Elige un cliente para ver sus contactos.</p>
                </div>
              ) : (
                <fieldset>
                  <legend className="mb-3 text-sm font-semibold">¿Con quién tratas esta oferta?</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {opcionContacto(null, "Sin contacto específico", cuentaActual.tipo_persona === "juridica" ? "A nombre de la empresa" : "A nombre del cliente")}
                    {contactos.map((contacto) => opcionContacto(
                      contacto.id,
                      nombreContacto(contacto),
                      [contacto.area, contacto.cargo].filter(Boolean).join(" · ") || contacto.telefono || "Sin cargo registrado",
                      contacto.es_principal,
                    ))}
                  </div>
                  {contactos.length === 0 && <p className="mt-3 text-xs text-muted-foreground">Este cliente no tiene contactos registrados. Puedes continuar y agregarlos después en su ficha.</p>}
                </fieldset>
              )}
            </div>
          </div>

          <footer className="flex shrink-0 items-center justify-between gap-4 border-t border-border px-5 py-3 sm:px-6">
            <p className="min-w-0 truncate text-sm" aria-live="polite">
              {cuentaActual
                ? <><strong className="font-semibold">{getClientName(cuentaActual)}</strong>{contactoActual && <span className="text-muted-foreground"> · {nombreContacto(contactoActual)}</span>}</>
                : <span className="text-muted-foreground">Falta elegir el cliente</span>}
            </p>
            <div className="flex shrink-0 gap-2">
              <button type="button" onClick={onCancel} className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium">Cancelar</button>
              <button type="button" onClick={onContinue} disabled={!cuentaId} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">Continuar</button>
            </div>
          </footer>
        </section>
      </div>

      <NuevaCuentaComercialWizard
        open={nuevoCliente}
        onClose={() => setNuevoCliente(false)}
        onSuccess={(id) => {
          setBuscar("");
          onSelect(id, null);
          setNuevoCliente(false);
        }}
      />
    </>
  );
}
