import { FileText, Package, Plus, Search, SlidersHorizontal, X, ZoomIn } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";

import { useBuscarProductosCatalogo } from "@/features/productos/productos.hooks";
import { CAPAS, TROQUELES, nombreMaterial } from "@/features/productos/productos.model";
import SubirFotoButton from "@/features/productos/SubirFotoButton";
import Modal from "@/components/ui/Modal";
import Pagination from "@/components/ui/Pagination";
import type { ProductType } from "./RequerimientoStepProducto"; //Archivo donde se define si es boboina o bolsa
import type { OpcionCatalogo, ProductoBusquedaResultado } from "@/features/comercial/comercial.types";

// El generador de PDF es pesado: se descarga solo al pedir una ficha.
const FichaTecnicaPDF = lazy(() => import("@/features/productos/FichaTecnicaPDF"));

interface RequerimientoStepBusquedaProductoProps {
  product: ProductType;
  onProductSelect?: (producto: ProductoBusquedaResultado) => void;
  versionesEnCarrito?: number[];
  onAddToCart?: (producto: ProductoBusquedaResultado) => void;
  onCreateNew: () => void;
  /** Crear otro producto a partir de este, cambiando algún dato. */
  onUsarBase?: (producto: ProductoBusquedaResultado) => void;
}

const SIN_FILTROS = {
  texto: "", material: "", color: "", micraje: "", capas: "", troquel: "", impresion: "", fuelle: "",
  fuelleIzquierdo: "", fuelleDerecho: "", fuelleFondo: "", ancho: "", largo: "", metros: "", parecidas: false,
};
type Filtros = typeof SIN_FILTROS;
type Clave = Exclude<keyof Filtros, "parecidas">;

/** Cuánto puede variar cada lado al incluir medidas parecidas. */
const MARGEN_CM = 5;

const MUESTRAS: Record<string, string> = {
  NEGRO: "#1f2937", BLANCO: "#ffffff", CRISTAL: "#eef6fb", TRANSPARENTE: "#eef6fb", NATURAL: "#f5f1e6", AMARILLO: "#facc15",
  AZUL: "#1d4ed8", CELESTE: "#7dd3fc", ROJO: "#dc2626", NARANJA: "#f97316", ROSADO: "#f472b6", VERDE: "#16a34a", LILA: "#c4b5fd",
  "VERDE LECHUGA": "#84cc16", "VERDE LECHIGA": "#84cc16", "VERDE BANDERA": "#15803d", "VERDE COCA": "#4d7c0f", FOSFORESCENTE: "#d9f99d",
  MORADO: "#7e22ce", VINO: "#7f1d1d", PLATEADO: "#cbd5e1", PLOMO: "#6b7280", GRIS: "#9ca3af", CAFE: "#78350f", MARRON: "#78350f",
};

const sinTildes = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function muestra(color: string | null | undefined): string | undefined {
  const clave = sinTildes(color ?? "").trim().toUpperCase();
  return MUESTRAS[clave] ?? MUESTRAS[clave.split(" ")[0]];
}
const siNo = (valor: string) => (valor === "" ? undefined : valor === "true");
const cm = (valor: string | number | null | undefined) => (valor == null || valor === "" ? "—" : String(Number(valor)));

function formatLabel(value: string | null | undefined) {
  if (!value) return "";
  const texto = value.replaceAll("_", " ").toLowerCase().replace("pestana", "pestaña");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function medidaProducto(producto: ProductoBusquedaResultado) {
  const { especificacion_bolsa: bolsa, especificacion_bobina: bobina } = producto;
  if (bolsa) return `${cm(bolsa.ancho_desdoblado ?? bolsa.ancho_doblado)} × ${cm(bolsa.largo_desdoblado ?? bolsa.largo_doblado)} cm`;
  if (bobina) return [`${cm(bobina.ancho)} cm`, bobina.longitud && `${cm(bobina.longitud)} m`].filter(Boolean).join(" × ");
  return "";
}

const nombreTroquel = (valor: string) => TROQUELES.find(({ value }) => value === valor)?.label ?? formatLabel(valor);

/** «Fuelle 5 + 5 cm», «Fondo 4 cm» o vacío si no lleva. */
function fuellesProducto(producto: ProductoBusquedaResultado) {
  const medidas = producto.especificacion_bolsa ?? producto.especificacion_bobina;
  const con = (...valores: (string | number | null | undefined)[]) => valores.filter((valor) => Number(valor) > 0).map((valor) => Number(valor)).join(" + ");
  const laterales = con(medidas?.fuelle_izquierdo, medidas?.fuelle_derecho);
  const fondo = con(medidas?.fuelle_inferior, medidas?.fuelle_superior);
  return [laterales && `Fuelle ${laterales} cm`, fondo && `Fondo ${fondo} cm`].filter(Boolean).join(" · ") || (producto.especificacion_bolsa?.fuelle ? "Con fuelle" : "");
}

/** Mínimo y máximo de una medida: iguales si debe ser exacta. */
function rango(valor: string, margen: number): [number | undefined, number | undefined] {
  if (!valor) return [undefined, undefined];
  return [Math.max(0, Number(valor) - margen), Number(valor) + margen];
}

/** La foto del producto o, si no tiene, un dibujo de su tipo y color. */
function FotoProducto({ producto, className }: { producto: ProductoBusquedaResultado; className: string }) {
  const [fallida, setFallida] = useState<string | null>(null);
  if (producto.imagen && producto.imagen !== fallida) {
    return <img src={producto.imagen} alt={`Foto de ${producto.producto_nombre}`} loading="lazy" onError={() => setFallida(producto.imagen)} className={`${className} object-contain`} />;
  }
  const relleno = muestra(producto.color_bolsa) ?? "#cbd5e1";
  return (
    <svg viewBox="0 0 80 92" role="img" aria-label="Sin foto: dibujo de referencia" className={`${className} p-2`} stroke="#64748b" strokeWidth="1.5" strokeLinejoin="round">
      {producto.especificacion_bobina ? (
        <>
          <path d="M20 24v44c0 6 9 11 20 11s20-5 20-11V24" fill={relleno} />
          <ellipse cx="40" cy="24" rx="20" ry="10" fill={relleno} />
          <ellipse cx="40" cy="24" rx="7" ry="3.5" fill="#fff" />
        </>
      ) : (
        <>
          <path d="M14 14h52l-3 9 3 57H14l3-57z" fill={relleno} />
          <path d="M17 23h46" fill="none" strokeDasharray="3 2.5" />
          <path d="M24 32l-2 40M56 32l2 40" fill="none" opacity=".35" />
        </>
      )}
    </svg>
  );
}

const claseBoton = "inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-lg border border-border px-2.5 py-2 text-xs font-semibold text-foreground hover:bg-secondary";
const claseDatos = "grid grid-cols-2 gap-1.5 sm:grid-cols-3";
const claseCampo = "h-9 w-full min-w-0 rounded-lg border border-border bg-background px-2.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";

/** Una línea del formulario: el nombre a la izquierda y el campo a la derecha. */
function Fila({ etiqueta, id, children }: { etiqueta: string; id?: string; children: ReactNode }) {
  return (
    <div role={id ? undefined : "group"} aria-label={id ? undefined : etiqueta} className="grid grid-cols-[5rem_minmax(0,1fr)] items-start gap-2">
      {id ? <label htmlFor={id} className="pt-2 text-xs font-semibold text-foreground">{etiqueta}</label> : <span className="pt-2 text-xs font-semibold text-foreground">{etiqueta}</span>}
      <div className="min-w-0 space-y-2">{children}</div>
    </div>
  );
}

type OpcionTexto = { valor: string; total: number };

function Lista({ id, etiqueta, valor, opciones, nombre, onCambio }: {
  id: string; etiqueta: string; valor: string; opciones: OpcionTexto[]; nombre: (valor: string) => string; onCambio: (valor: string) => void;
}) {
  return (
    <Fila etiqueta={etiqueta} id={id}>
      <select id={id} value={valor} onChange={(event) => onCambio(event.target.value)} className={claseCampo}>
        <option value="">Todos</option>
        {opciones.map((opcion) => <option key={opcion.valor} value={opcion.valor}>{nombre(opcion.valor)} ({opcion.total})</option>)}
      </select>
    </Fila>
  );
}

/** Volver a tocar la opción elegida la quita. */
function SiNo({ valor, onCambio }: { valor: string; onCambio: (valor: string) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {([["true", "Sí"], ["false", "No"]] as const).map(([opcion, texto]) => (
        <button
          key={opcion}
          type="button"
          aria-pressed={valor === opcion}
          onClick={() => onCambio(valor === opcion ? "" : opcion)}
          className={`h-9 rounded-lg border text-sm font-medium transition ${valor === opcion ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:border-primary/50"}`}
        >
          {texto}
        </button>
      ))}
    </div>
  );
}

const Muestra = ({ color, className = "" }: { color: string; className?: string }) => {
  const fondo = muestra(color);
  return <span aria-hidden="true" className={`h-3.5 w-3.5 shrink-0 rounded-full border border-black/20 ${className}`} style={fondo ? { backgroundColor: fondo } : { background: "repeating-linear-gradient(45deg,#e2e8f0 0 2px,#fff 2px 4px)" }} />;
};

/** Se escribe el color y se elige entre los que existen, para que un error de tipeo no dé cero resultados. */
function CampoColor({ valor, opciones, onCambio }: { valor: string; opciones: OpcionTexto[]; onCambio: (valor: string) => void }) {
  const [texto, setTexto] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);
  const buscado = sinTildes(texto).trim().toUpperCase();
  const encontrados = opciones
    .filter((opcion) => sinTildes(opcion.valor).toUpperCase().includes(buscado))
    .sort((a, b) => a.valor.localeCompare(b.valor, "es"));
  const elegir = (color: string) => { onCambio(color); setTexto(""); setAbierto(false); };

  return (
    <div className="relative">
      {valor && <Muestra color={valor} className="absolute left-2.5 top-1/2 -translate-y-1/2" />}
      <input
        id="catalogo-color"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={abierto}
        aria-controls="catalogo-color-lista"
        aria-activedescendant={abierto && encontrados[activo] ? `catalogo-color-${activo}` : undefined}
        value={valor ? formatLabel(valor) : texto}
        placeholder="Escribe un color"
        onFocus={(event) => { event.target.select(); setAbierto(true); setActivo(0); }}
        onBlur={() => {
          // Lo escrito vale si es un color exacto o solo puede ser uno.
          const exacto = encontrados.find((opcion) => sinTildes(opcion.valor).toUpperCase() === buscado) ?? (encontrados.length === 1 ? encontrados[0] : undefined);
          if (!valor && buscado && exacto) elegir(exacto.valor);
          setTexto("");
          setAbierto(false);
        }}
        onChange={(event) => { if (valor) onCambio(""); setTexto(event.target.value); setActivo(0); setAbierto(true); }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setAbierto(false);
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setAbierto(true);
            setActivo((actual) => Math.max(0, Math.min(encontrados.length - 1, actual + (event.key === "ArrowDown" ? 1 : -1))));
          }
          if (event.key === "Enter" && abierto && encontrados[activo]) { event.preventDefault(); elegir(encontrados[activo].valor); }
        }}
        className={`${claseCampo} ${valor ? "pl-8 pr-8" : ""}`}
      />
      {valor && (
        <button type="button" aria-label="Quitar color" onClick={() => elegir("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
      {abierto && (
        <div id="catalogo-color-lista" role="listbox" aria-label="Colores" className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-border bg-card p-1 shadow-lg">
          {encontrados.map((opcion, indice) => (
            <button
              key={opcion.valor}
              id={`catalogo-color-${indice}`}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={indice === activo}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActivo(indice)}
              onClick={() => elegir(opcion.valor)}
              className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm ${indice === activo ? "bg-secondary" : ""}`}
            >
              <Muestra color={opcion.valor} />
              <span className="min-w-0 flex-1 truncate">{formatLabel(opcion.valor)}</span>
              <span className="text-xs text-muted-foreground">{opcion.total}</span>
            </button>
          ))}
          {encontrados.length === 0 && <p className="px-2 py-1.5 text-xs text-muted-foreground">No hay productos de ese color.</p>}
        </div>
      )}
    </div>
  );
}

function ActiveFilter({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-md border border-primary/20 bg-primary/5 py-1 pl-2 pr-1 text-xs font-medium text-primary">
      <span className="truncate">{label}</span>
      <button type="button" aria-label={`Quitar filtro ${label}`} onClick={onRemove} className="rounded p-0.5 hover:bg-primary/10 focus:outline-none focus:ring-2 focus:ring-primary">
        <X className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}

export default function RequerimientoStepBusquedaProducto({
  product,
  onProductSelect,
  versionesEnCarrito = [],
  onAddToCart,
  onCreateNew,
  onUsarBase,
}: RequerimientoStepBusquedaProductoProps) {
  const [filtros, setFiltros] = useState<Filtros>(SIN_FILTROS);
  // Lo que se escribe se busca al hacer una pausa, no en cada letra.
  const [aplicados, setAplicados] = useState<Filtros>(SIN_FILTROS);
  const [pagina, setPagina] = useState(1);
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [productoDetalle, setProductoDetalle] = useState<ProductoBusquedaResultado | null>(null);
  const [fotoAmpliada, setFotoAmpliada] = useState(false);
  const [fichaPDF, setFichaPDF] = useState<ProductoBusquedaResultado | null>(null);
  const resultados = useRef<HTMLElement>(null);

  useEffect(() => {
    const espera = window.setTimeout(() => { setAplicados(filtros); setPagina(1); }, 250);
    return () => window.clearTimeout(espera);
  }, [filtros]);
  useEffect(() => { resultados.current?.scrollTo?.({ top: 0 }); }, [pagina, aplicados]);

  const esBolsa = product === "bag";
  // La categoría se determina en el paso anterior y se conserva la API existente.
  const categoria = esBolsa ? "bolsas" : product === "roll" ? "bobinas" : "";
  const margen = aplicados.parecidas ? MARGEN_CM : 0;
  const [anchoMin, anchoMax] = rango(aplicados.ancho, margen);
  const [largoMin, largoMax] = rango(aplicados.largo, margen);

  const {
    data: catalogoData,
    isLoading: catalogoLoading,
    isFetching: buscando,
    error: catalogoError,
  } = useBuscarProductosCatalogo(
    {
      categoria,
      pagina,
      q: aplicados.texto.trim() || undefined,
      material: aplicados.material || undefined,
      color: aplicados.color || undefined,
      micraje: aplicados.micraje || undefined,
      capas: aplicados.capas || undefined,
      impresion: siNo(aplicados.impresion),
      fuelle_izquierdo: aplicados.fuelleIzquierdo || undefined,
      fuelle_derecho: aplicados.fuelleDerecho || undefined,
      fuelle_fondo: aplicados.fuelleFondo || undefined,
      ...(esBolsa ? {
        ancho_bolsa_min: anchoMin, ancho_bolsa_max: anchoMax,
        largo_bolsa_min: largoMin, largo_bolsa_max: largoMax,
        fuelle: siNo(aplicados.fuelle),
        tipo_troquel: aplicados.troquel || undefined,
      } : {
        ancho_bobina_min: anchoMin, ancho_bobina_max: anchoMax,
        longitud_min: aplicados.metros || undefined, longitud_max: aplicados.metros || undefined,
      }),
    },
    !!categoria
  );

  const productos = catalogoData?.productos || [];
  const cantidad = catalogoData?.cantidad || 0;
  // Al subir una foto el catálogo se actualiza; el detalle abierto debe mostrarla.
  const detalleActual = productos.find((producto) => producto.version_id === productoDetalle?.version_id) ?? productoDetalle;
  const porPagina = catalogoData?.por_pagina ?? 12;
  const totalPaginas = catalogoData?.total_paginas ?? 1;
  const tipoProductoLabel = esBolsa ? "bolsas" : "bobinas";

  const poner = (clave: Clave, valor: string) => setFiltros((actual) => ({ ...actual, [clave]: valor }));
  // Las medidas del fuelle solo tienen sentido mientras se piden bolsas con fuelle.
  const ponerFuelle = (valor: string) => setFiltros((actual) => ({ ...actual, fuelle: valor, fuelleIzquierdo: "", fuelleDerecho: "", fuelleFondo: "" }));
  const limpiar = () => setFiltros(SIN_FILTROS);
  const verDetalle = (producto: ProductoBusquedaResultado) => { setProductoDetalle(producto); onProductSelect?.(producto); };

  /** Opciones que existen en el catálogo; la elegida se mantiene a la vista aunque ya no tenga productos. */
  const opcionesDe = (clave: keyof NonNullable<typeof catalogoData>["opciones"], elegida: string): { valor: string; total: number }[] => {
    const filas = (catalogoData?.opciones?.[clave] ?? []).map((fila: OpcionCatalogo) => ({ valor: String(clave === "micraje" ? Number(fila.valor) : fila.valor), total: fila.total }));
    return elegida && !filas.some((fila) => fila.valor === elegida) ? [{ valor: elegida, total: 0 }, ...filas] : filas;
  };
  /** Todas las opciones que se pueden registrar, aunque hoy no tengan productos, y las antiguas que ya no se ofrecen. */
  const opcionesFijas = (clave: "troquel" | "capas", fijas: typeof TROQUELES): OpcionTexto[] => {
    const filas = opcionesDe(clave, "").map((fila) => ({ ...fila, valor: fila.valor.toLowerCase() }));
    return [
      ...fijas.map(({ value }) => ({ valor: value, total: filas.find((fila) => fila.valor === value)?.total ?? 0 })),
      ...filas.filter((fila) => !fijas.some(({ value }) => value === fila.valor)),
    ];
  };

  const unidadMedida = filtros.parecidas ? `± ${MARGEN_CM} cm` : "cm";
  const activos: { clave: Clave; texto: string }[] = ([
    { clave: "texto", texto: `«${filtros.texto.trim()}»` },
    { clave: "material", texto: nombreMaterial(filtros.material) },
    { clave: "color", texto: `Color ${filtros.color.toLowerCase()}` },
    { clave: "ancho", texto: `Ancho ${filtros.ancho} ${unidadMedida}` },
    { clave: "largo", texto: `Largo ${filtros.largo} ${unidadMedida}` },
    { clave: "metros", texto: `${filtros.metros} m por rollo` },
    { clave: "impresion", texto: filtros.impresion === "true" ? "Con impresión" : "Sin impresión" },
    { clave: "micraje", texto: `${filtros.micraje} micras` },
    { clave: "fuelle", texto: filtros.fuelle === "true" ? "Con fuelle" : "Sin fuelle" },
    { clave: "fuelleIzquierdo", texto: `Fuelle ${filtros.fuelleIzquierdo} cm${filtros.fuelleDerecho ? " (izq.)" : ""}` },
    { clave: "fuelleDerecho", texto: `Fuelle ${filtros.fuelleDerecho} cm${filtros.fuelleIzquierdo ? " (der.)" : ""}` },
    { clave: "fuelleFondo", texto: `Fondo ${filtros.fuelleFondo} cm` },
    { clave: "troquel", texto: `Troquel ${nombreTroquel(filtros.troquel).toLowerCase()}` },
    { clave: "capas", texto: formatLabel(filtros.capas) },
  ] as { clave: Clave; texto: string }[]).filter(({ clave }) => filtros[clave].trim());
  const conMedida = Boolean(filtros.ancho || filtros.largo);

  const campoMedida = (clave: "ancho" | "largo" | "metros" | "micraje" | "fuelleIzquierdo" | "fuelleDerecho" | "fuelleFondo", texto: string, ejemplo = texto) => (
    <input
      type="number"
      min="0"
      step="any"
      aria-label={texto}
      placeholder={ejemplo}
      value={filtros[clave]}
      onChange={(event) => poner(clave, event.target.value)}
      className={claseCampo}
    />
  );
  const medidasFuelle = (
    <>
      <div className="grid grid-cols-2 gap-2">
        {campoMedida("fuelleIzquierdo", "Fuelle izquierdo (cm)", "Izquierdo")}
        {campoMedida("fuelleDerecho", "Fuelle derecho (cm)", "Derecho")}
      </div>
      <p className="text-[11px] leading-4 text-muted-foreground">En cm. Si escribes uno solo, busca en cualquiera de los dos lados.</p>
      {campoMedida("fuelleFondo", "Fuelle de fondo (cm)", "Fondo o superior")}
    </>
  );

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <div className="flex shrink-0 flex-wrap gap-2 border-b border-border px-4 py-3 sm:px-5">
        <div className="relative min-w-0 flex-1 basis-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            id="catalogo-producto-busqueda"
            type="search"
            autoComplete="off"
            value={filtros.texto}
            onChange={(event) => poner("texto", event.target.value)}
            placeholder={esBolsa ? "Escribe lo que pide el cliente: baja negro 50x60" : "Escribe lo que pide el cliente: baja cristal 70"}
            aria-label="Buscar por material, color, medida, nombre o código"
            className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15"
          />
        </div>
        <button
          type="button"
          onClick={() => setMostrarFiltros((visible) => !visible)}
          aria-expanded={mostrarFiltros}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-border px-3 text-sm font-medium text-foreground hover:bg-secondary lg:hidden"
        >
          <SlidersHorizontal className="h-4 w-4" /> Filtros{activos.length > 0 && ` (${activos.length})`}
        </button>
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-primary/30 px-3 text-sm font-semibold text-primary hover:bg-primary/5"
        >
          <Plus className="h-4 w-4" /> Crear producto nuevo
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <aside aria-label="Filtros" className={`${mostrarFiltros ? "max-h-[45%]" : "hidden"} shrink-0 space-y-3 overflow-y-auto border-b border-border p-4 lg:block lg:max-h-none lg:w-80 lg:border-b-0 lg:border-r`}>
          <Lista id="catalogo-material" etiqueta="Material" valor={filtros.material} opciones={opcionesDe("material", filtros.material)} nombre={nombreMaterial} onCambio={(valor) => poner("material", valor)} />
          <Fila etiqueta="Color" id="catalogo-color">
            <CampoColor valor={filtros.color} opciones={opcionesDe("color", filtros.color)} onCambio={(valor) => poner("color", valor)} />
          </Fila>
          <Fila etiqueta={esBolsa ? "Medida (cm)" : "Medida"}>
            <div className="grid grid-cols-2 gap-2">
              {campoMedida("ancho", "Ancho (cm)", "Ancho")}
              {esBolsa ? campoMedida("largo", "Largo (cm)", "Largo") : campoMedida("metros", "Metros")}
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-foreground">
              <input type="checkbox" checked={filtros.parecidas} onChange={(event) => setFiltros((actual) => ({ ...actual, parecidas: event.target.checked }))} className="h-4 w-4 accent-primary" />
              {esBolsa ? "Medidas parecidas" : "Anchos parecidos"} (± {MARGEN_CM} cm)
            </label>
          </Fila>
          <Fila etiqueta="Espesor">{campoMedida("micraje", "Espesor en micras", "Micras, ej. 35")}</Fila>
          <Fila etiqueta="Impresión"><SiNo valor={filtros.impresion} onCambio={(valor) => poner("impresion", valor)} /></Fila>
          <Fila etiqueta="Fuelle">
            {esBolsa && <SiNo valor={filtros.fuelle} onCambio={ponerFuelle} />}
            {(!esBolsa || filtros.fuelle === "true") && medidasFuelle}
          </Fila>
          {esBolsa && <Lista id="catalogo-troquel" etiqueta="Troquel" valor={filtros.troquel} opciones={opcionesFijas("troquel", TROQUELES)} nombre={nombreTroquel} onCambio={(valor) => poner("troquel", valor)} />}
          <Lista id="catalogo-capas" etiqueta="Capas" valor={filtros.capas} opciones={opcionesFijas("capas", CAPAS)} nombre={formatLabel} onCambio={(valor) => poner("capas", valor)} />
        </aside>

        <section ref={resultados} aria-label="Resultados del catálogo" aria-busy={buscando} className="min-h-0 min-w-0 flex-1 space-y-3 overflow-y-auto p-4 sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="mr-1 text-sm font-semibold text-foreground" aria-live="polite">
              {catalogoLoading ? "Buscando…" : `${cantidad} ${cantidad === 1 ? tipoProductoLabel.slice(0, -1) : tipoProductoLabel}`}
            </p>
            {activos.map(({ clave, texto }) => <ActiveFilter key={clave} label={texto} onRemove={() => (clave === "fuelle" ? ponerFuelle("") : poner(clave, ""))} />)}
            {activos.length > 0 && <button type="button" onClick={limpiar} className="px-1 py-1 text-xs font-medium text-primary hover:underline">Limpiar todo</button>}
          </div>

        {catalogoLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div key={item} className="animate-pulse overflow-hidden rounded-2xl border border-border bg-card">
                <div className="space-y-3 p-3">
                  <div className="h-4 w-2/3 rounded bg-secondary" />
                  <div className="h-3 w-1/2 rounded bg-secondary" />
                  <div className="h-8 rounded-lg bg-secondary" />
                </div>
              </div>
            ))}
          </div>
        ) : catalogoError ? (
          <div className="rounded-xl border border-destructive/20 bg-destructive/5 px-5 py-7 text-center">
            <Package className="mx-auto h-8 w-8 text-destructive" />
            <h4 className="mt-2 font-semibold text-foreground">No se pudo cargar el catálogo</h4>
            <p className="mt-1 text-sm text-muted-foreground">
              Verifica tu conexión e inténtalo nuevamente.
            </p>
          </div>
        ) : productos.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card px-5 py-8 text-center">
            <h4 className="font-semibold text-foreground">No hay {tipoProductoLabel} con esas características</h4>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              {conMedida && !filtros.parecidas ? "Puede haber una medida cercana que le sirva al cliente." : "Quita algún filtro o crea el producto con lo que pide el cliente."}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {conMedida && !filtros.parecidas && (
                <button type="button" onClick={() => setFiltros((actual) => ({ ...actual, parecidas: true }))} className="rounded-lg border border-primary/30 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/5">
                  Buscar medidas parecidas (± {MARGEN_CM} cm)
                </button>
              )}
              {activos.length > 0 && <button type="button" onClick={limpiar} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-foreground hover:bg-secondary">Limpiar filtros</button>}
              <button type="button" onClick={onCreateNew} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">Crear producto nuevo</button>
            </div>
          </div>
        ) : (
          <>
            <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 ${buscando ? "opacity-60" : ""}`}>
              {productos.map((producto) => {
                const enCarrito = versionesEnCarrito.includes(producto.version_id);
                return (
                  <article key={producto.version_id} className="flex min-w-0 flex-col rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/40">
                    <div className="flex min-w-0 gap-3">
                      <button type="button" onClick={() => verDetalle(producto)} aria-label={`Ver ${producto.producto_nombre}`} className="h-28 w-24 shrink-0 overflow-hidden rounded-lg border border-border bg-secondary/40 hover:border-primary/50">
                        <FotoProducto producto={producto} className="h-full w-full" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <h4 className="line-clamp-2 text-sm font-semibold leading-5 text-foreground" title={producto.producto_nombre}>{producto.producto_nombre}</h4>
                        <p className="truncate text-xs text-muted-foreground">{[producto.producto_codigo, producto.subcategoria].filter(Boolean).join(" · ")}</p>
                        <p className="mt-1.5 text-sm font-medium text-foreground">{medidaProducto(producto)}</p>
                        <p className="text-xs text-muted-foreground">{[producto.micraje != null && producto.micraje !== "" && `${Number(producto.micraje)} micras`, producto.impresion ? "Con impresión" : "Sin impresión"].filter(Boolean).join(" · ")}</p>
                        {fuellesProducto(producto) && <p className="truncate text-xs text-muted-foreground" title={fuellesProducto(producto)}>{fuellesProducto(producto)}</p>}
                      </div>
                    </div>
                    <div className="mt-auto flex flex-wrap gap-2 pt-3">
                      <button type="button" onClick={() => verDetalle(producto)} className={claseBoton}>Detalles</button>
                      {onUsarBase && <button type="button" onClick={() => onUsarBase(producto)} title="Copia este producto para cambiarle la medida, el color u otro dato" className={claseBoton}>Usar de base</button>}
                      <button type="button" disabled={enCarrito} onClick={() => onAddToCart?.(producto)} className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-primary px-2.5 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-default disabled:opacity-60">
                        {enCarrito ? "En la oferta" : <><Plus className="h-4 w-4" /> Añadir</>}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
            {totalPaginas > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <p className="text-xs text-muted-foreground">Del {(pagina - 1) * porPagina + 1} al {Math.min(pagina * porPagina, cantidad)} de {cantidad}</p>
                <Pagination page={pagina} totalPages={totalPaginas} onPageChange={setPagina} previousLabel="Anterior" nextLabel="Siguiente" showFirstLast={false} ariaLabel="Páginas del catálogo" />
              </div>
            )}
          </>
        )}
        </section>
      </div>
      {productoDetalle && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setProductoDetalle(null); }}>
          <aside role="dialog" aria-modal="true" aria-label={`Detalles de ${productoDetalle.producto_nombre}`} className="flex h-full w-full max-w-xl flex-col overflow-hidden border-l border-border bg-card shadow-xl">
            <div className="flex shrink-0 items-start justify-between border-b border-border px-4 py-3">
              <div className="min-w-0"><p className="text-[11px] font-medium uppercase tracking-wide text-primary">Detalle del producto</p><h2 className="mt-0.5 truncate text-lg font-semibold">{productoDetalle.producto_nombre}</h2><p className="mt-0.5 text-xs text-muted-foreground">Código {productoDetalle.producto_codigo} · Versión {productoDetalle.version_numero}</p></div>
              <button type="button" onClick={() => setProductoDetalle(null)} aria-label="Cerrar detalles" className="ml-3 rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground focus:outline-none focus:ring-2 focus:ring-primary"><X className="h-4 w-4" /></button>
            </div>
            {detalleActual && <div className="flex shrink-0 items-center gap-4 border-b border-border bg-secondary/20 px-4 py-2.5">
              {detalleActual.imagen ? (
                <button type="button" onClick={() => setFotoAmpliada(true)} aria-label="Ampliar foto" title="Ampliar foto" className="group relative flex min-w-0 flex-1 cursor-zoom-in justify-center rounded-lg focus:outline-none focus:ring-2 focus:ring-primary">
                  <FotoProducto producto={detalleActual} className="h-28 w-full" />
                  <span className="absolute bottom-1 right-1 rounded-md border border-border bg-card p-1 text-muted-foreground group-hover:text-foreground"><ZoomIn className="h-4 w-4" aria-hidden="true" /></span>
                </button>
              ) : <FotoProducto producto={detalleActual} className="h-28 min-w-0 flex-1" />}
              <div className="flex shrink-0 flex-col gap-2">
                <button type="button" onClick={() => setFichaPDF(detalleActual)} className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-semibold text-foreground hover:bg-secondary">
                  <FileText className="h-4 w-4" /> Ficha PDF
                </button>
                <SubirFotoButton productoId={detalleActual.producto_id} tieneFoto={Boolean(detalleActual.imagen)} />
              </div>
            </div>}
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
              {productoDetalle.producto_descripcion && <p className="text-sm text-muted-foreground">{productoDetalle.producto_descripcion}</p>}
              <section aria-label="Características generales">
                <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Características generales</h3>
                <div className={claseDatos}>
                  <Detail label="Categoría" value={productoDetalle.categoria} /><Detail label="Subcategoría" value={productoDetalle.subcategoria} />
                  <Detail label="Material" value={productoDetalle.material} /><Detail label="Micraje" value={productoDetalle.micraje == null ? null : `${Number(productoDetalle.micraje)} µm`} />
                  <Detail label="Capas" value={formatLabel(productoDetalle.capas)} /><Detail label="Impresión" value={productoDetalle.impresion ? formatLabel(productoDetalle.tipo_impresion) || "Sí" : "Sin impresión"} />
                </div>
              </section>
              {productoDetalle.especificacion_bolsa && <section aria-label="Especificaciones de bolsa">
                <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Especificaciones de bolsa</h3>
                <div className={claseDatos}>
                  <Detail label="Ancho doblado" value={productoDetalle.especificacion_bolsa.ancho_doblado} unit="cm" /><Detail label="Ancho desdoblado" value={productoDetalle.especificacion_bolsa.ancho_desdoblado} unit="cm" />
                  <Detail label="Largo doblado" value={productoDetalle.especificacion_bolsa.largo_doblado} unit="cm" /><Detail label="Largo desdoblado" value={productoDetalle.especificacion_bolsa.largo_desdoblado} unit="cm" />
                  <Detail label="Tipo de sello" value={formatLabel(productoDetalle.especificacion_bolsa.tipo_sello)} /><Detail label="Tipo de troquel" value={formatLabel(productoDetalle.especificacion_bolsa.tipo_troquel)} />
                  <Detail label="Fuelle" value={fuellesProducto(productoDetalle) || "No"} />
                  <Detail label="Pestaña" value={formatLabel(productoDetalle.especificacion_bolsa.pestana)} />
                  <Detail label="Acabados especiales" value={formatLabel(productoDetalle.especificacion_bolsa.acabado_especial?.split(",").join(", "))} />
                  <Detail label="Otras características" value={productoDetalle.especificacion_bolsa.otras_caracteristicas} />
                </div>
              </section>}
              {productoDetalle.especificacion_bobina && <section aria-label="Especificaciones de bobina">
                <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Especificaciones de bobina</h3>
                <div className={claseDatos}>
                  <Detail label="Ancho" value={productoDetalle.especificacion_bobina.ancho} unit="cm" /><Detail label="Diámetro" value={productoDetalle.especificacion_bobina.diametro} unit="cm" />
                  <Detail label="Diámetro núcleo" value={productoDetalle.especificacion_bobina.diametro_nucleo} unit="cm" /><Detail label="Tipo de núcleo" value={productoDetalle.especificacion_bobina.tipo_nucleo} />
                  <Detail label="Peso" value={productoDetalle.especificacion_bobina.peso} unit="kg" /><Detail label="Metros por rollo" value={productoDetalle.especificacion_bobina.longitud} unit="m" />
                  <Detail label="Otras características" value={productoDetalle.especificacion_bobina.otras_caracteristicas} />
                </div>
              </section>}
            </div>
            <div className="flex shrink-0 gap-2 border-t border-border bg-card p-3">
              <button type="button" onClick={() => setProductoDetalle(null)} className="flex-1 rounded-lg border border-border px-3 py-2.5 text-sm font-medium hover:bg-secondary focus:outline-none focus:ring-2 focus:ring-primary">Seguir explorando</button>
              {onUsarBase && <button type="button" onClick={() => { onUsarBase(productoDetalle); setProductoDetalle(null); }} className="flex-1 rounded-lg border border-border px-3 py-2.5 text-sm font-medium hover:bg-secondary focus:outline-none focus:ring-2 focus:ring-primary">Usar de base</button>}
              <button type="button" disabled={versionesEnCarrito.includes(productoDetalle.version_id)} onClick={() => { onAddToCart?.(productoDetalle); setProductoDetalle(null); }} className="flex-1 rounded-lg bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-default disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2">{versionesEnCarrito.includes(productoDetalle.version_id) ? "Ya está en el carrito" : "Añadir al carrito"}</button>
            </div>
          </aside>
        </div>
      )}
      {detalleActual?.imagen && (
        <Modal open={fotoAmpliada} onClose={() => setFotoAmpliada(false)} size="xl" closeLabel="Cerrar foto">
          <p className="truncate px-4 py-3 pr-12 text-sm font-semibold">{detalleActual.producto_nombre}</p>
          <FotoProducto producto={detalleActual} className="h-[calc(100vh-6rem)] w-full bg-white" />
        </Modal>
      )}
      {fichaPDF && (
        <Suspense fallback={null}>
          <FichaTecnicaPDF
            producto={{ id: fichaPDF.producto_id, codigo: fichaPDF.producto_codigo, nombre: fichaPDF.producto_nombre }}
            categoria={fichaPDF.categoria ?? ""}
            onClose={() => setFichaPDF(null)}
          />
        </Suspense>
      )}
    </div>
  );
}

function Detail({ label, value, unit }: { label: string; value: string | number | boolean | null | undefined; unit?: string }) {
  if (value === null || value === undefined || value === "") return null;
  return <div className="rounded-lg border border-border/70 bg-secondary/20 px-2.5 py-1.5"><p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p><p className="break-words text-sm font-medium text-foreground">{String(value)}{unit ? ` ${unit}` : ""}</p></div>;
}
