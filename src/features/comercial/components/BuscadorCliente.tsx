import { useMemo, useState } from "react";
import { Search } from "lucide-react";

import { buscarClientes, ordenarClientes } from "../clientes.model";
import type { CuentaComercial } from "../comercial.types";
import { textoDocumento } from "../utils/datosContacto";
import { getClientName } from "../utils/comercial.formatters";

const A_LA_VISTA = 8;

/** Elige un cliente escribiendo parte de su nombre, alias, documento, teléfono o código. */
export default function BuscadorCliente({ id, clientes, valor, onCambio, cargando = false, disabled = false }: {
  id: string;
  clientes: CuentaComercial[];
  valor: number | null;
  onCambio: (id: number | null) => void;
  cargando?: boolean;
  disabled?: boolean;
}) {
  const [texto, setTexto] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);
  const elegido = clientes.find((cliente) => cliente.id === valor);
  const encontrados = useMemo(() => buscarClientes(ordenarClientes(clientes, "alfabetico"), texto), [clientes, texto]);
  const visibles = encontrados.slice(0, A_LA_VISTA);

  const elegir = (cliente: CuentaComercial) => { onCambio(cliente.id); setTexto(""); setAbierto(false); };

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input
        id={id}
        type="search"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={abierto}
        aria-controls={`${id}-lista`}
        aria-activedescendant={abierto && visibles[activo] ? `${id}-${visibles[activo].id}` : undefined}
        value={elegido ? getClientName(elegido) : texto}
        placeholder={cargando ? "Cargando clientes…" : "Escribe el nombre, alias o NIT…"}
        disabled={disabled || cargando}
        onFocus={(event) => { event.target.select(); setAbierto(!elegido); }}
        onBlur={() => setAbierto(false)}
        onChange={(event) => {
          if (elegido) onCambio(null);
          setTexto(event.target.value);
          setActivo(0);
          setAbierto(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setAbierto(false);
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setAbierto(true);
            setActivo((actual) => Math.max(0, Math.min(visibles.length - 1, actual + (event.key === "ArrowDown" ? 1 : -1))));
          }
          if (event.key === "Enter" && abierto) {
            event.preventDefault();
            if (visibles[activo]) elegir(visibles[activo]);
          }
        }}
        className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:bg-secondary disabled:opacity-70"
      />
      {abierto && (
        <div id={`${id}-lista`} role="listbox" aria-label="Clientes encontrados" className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-border bg-card p-1 shadow-lg">
          {visibles.map((cliente, index) => {
            const nombre = getClientName(cliente);
            const datos = [cliente.razon_social !== nombre && cliente.razon_social, cliente.alias, textoDocumento(cliente), cliente.codigo_cliente && `Cliente #${cliente.codigo_cliente}`];
            return (
              <button
                key={cliente.id}
                id={`${id}-${cliente.id}`}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={index === activo}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActivo(index)}
                onClick={() => elegir(cliente)}
                className={`flex w-full flex-col items-start rounded-md px-3 py-1.5 text-left ${index === activo ? "bg-secondary" : ""}`}
              >
                <span className="text-sm font-medium text-foreground">{nombre}</span>
                <span className="text-xs text-muted-foreground">{datos.filter(Boolean).join(" · ") || "Sin documento"}</span>
              </button>
            );
          })}
          {visibles.length === 0 && <p className="px-3 py-2 text-sm text-muted-foreground">No se encontraron clientes.</p>}
          {encontrados.length > A_LA_VISTA && <p className="px-3 py-1.5 text-xs text-muted-foreground">Hay {encontrados.length - A_LA_VISTA} más: sigue escribiendo para encontrarlos.</p>}
        </div>
      )}
    </div>
  );
}
