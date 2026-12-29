import { Fragment, useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { api } from "@/api/api.config";

export interface RodilloSugerido {
  id: number;
  codigo: string;
  identificacion: string;
  maquina: string;
  sirve: boolean;
  /** «vuelta 50 cm» o por qué no sirve. */
  detalle: string;
  observaciones: string;
}

type Medida = string | number | null | undefined;

/** Datos del producto con los que el servidor ordena los rodillos. */
export interface ConsultaRodillos {
  ancho_doblado?: Medida;
  ancho_desdoblado?: Medida;
  largo_doblado?: Medida;
  largo_desdoblado?: Medida;
  sello?: string;
  /** Total de las dos caras: cada color ocupa un rodillo. */
  colores?: Medida;
  dimensionada?: boolean;
  /** «degradado» y «trameado» descartan las máquinas que no los hacen. */
  tratamiento?: string;
}

/** Rodillos de flexografía, primero los que sirven. La regla está en el servidor. */
export function useRodillosSugeridos(consulta: ConsultaRodillos, activa = true) {
  const [rodillos, setRodillos] = useState<RodilloSugerido[]>([]);
  const [error, setError] = useState(false);
  const clave = JSON.stringify(Object.fromEntries(
    Object.entries(consulta).filter(([, valor]) => valor !== null && valor !== undefined && valor !== "" && valor !== false),
  ));
  useEffect(() => {
    if (!activa) return;
    let vigente = true;
    const espera = window.setTimeout(() => {
      api.get<RodilloSugerido[]>("/recursos/rodillos/sugeridos/", { params: JSON.parse(clave) })
        .then((datos) => { if (vigente) { setRodillos(Array.isArray(datos) ? datos : []); setError(false); } })
        .catch(() => { if (vigente) setError(true); });
    }, 250);
    return () => { vigente = false; window.clearTimeout(espera); };
  }, [clave, activa]);
  return { rodillos, error };
}

const colorMaquina = (maquina: string) =>
  /azul/i.test(maquina) ? "bg-blue-100 text-blue-800" : /roj/i.test(maquina) ? "bg-red-100 text-red-800" : "bg-slate-200 text-slate-800";

const Maquina = ({ nombre }: { nombre: string }) => (
  <span className={`shrink-0 rounded px-2 py-0.5 text-xs font-bold ${colorMaquina(nombre)}`}>{nombre}</span>
);

/** «65», «48,5» o «roja 65»: cada palabra debe ser el inicio del número o parte de la máquina. */
const coincide = (rodillo: RodilloSugerido, texto: string) =>
  texto.toLowerCase().replace(/,/g, ".").split(/\s+/).filter(Boolean).every((palabra) =>
    rodillo.identificacion.toLowerCase().startsWith(palabra) || rodillo.maquina.toLowerCase().includes(palabra));

/**
 * Buscador de rodillos. Lo escrito solo busca: se guarda la fila elegida, que
 * siempre lleva su máquina, porque un mismo número existe en varias.
 */
export default function RodilloSelect({ etiqueta, rodillos, valor, por, ayuda, maquina, quitable = true, onCambio, claseEtiqueta, claseCampo }: {
  etiqueta: string;
  rodillos: RodilloSugerido[];
  valor: string | number | null | undefined;
  /** Con qué se guarda: el producto usa el código y la OT, el id. */
  por: "codigo" | "id";
  /** Texto del campo vacío. */
  ayuda: string;
  /** Máquina de la cara A: las dos caras se imprimen en la misma. */
  maquina?: string;
  quitable?: boolean;
  onCambio: (rodillo: RodilloSugerido | null) => void;
  claseEtiqueta: string;
  claseCampo: string;
}) {
  const id = useId();
  const [texto, setTexto] = useState("");
  const [filtro, setFiltro] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [activa, setActiva] = useState(-1);
  // Mientras se busca otro, el elegido se conserva.
  const [cambiando, setCambiando] = useState(false);

  const lista = useRef<HTMLDivElement>(null);
  // Que no quede tapada por el borde de la ventana.
  useEffect(() => { if (abierto) lista.current?.scrollIntoView?.({ block: "nearest" }); }, [abierto]);

  const elegido = rodillos.find((rodillo) => String(rodillo[por]) === String(valor ?? ""));
  const maquinas = [...new Set(rodillos.map((rodillo) => rodillo.maquina))].sort();
  const disponibles = rodillos.filter((rodillo) => !maquina || rodillo.maquina === maquina);
  const sugeridos = disponibles.filter((rodillo) => rodillo.sirve).slice(0, 3);
  const resultados = disponibles.filter((rodillo) => (maquina || !filtro || rodillo.maquina === filtro) && coincide(rodillo, texto));
  const repetido = resultados.some((uno) => resultados.some((otro) => uno.identificacion === otro.identificacion && uno.maquina !== otro.maquina));
  const cerrar = () => { setAbierto(false); setActiva(-1); if (cambiando) { setCambiando(false); setTexto(""); setFiltro(""); } };
  const elegir = (rodillo: RodilloSugerido) => { setTexto(""); setFiltro(""); cerrar(); onCambio(rodillo); };

  const alTeclear = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setAbierto(true);
      if (resultados.length) setActiva((actual) => (actual + (event.key === "ArrowDown" ? 1 : actual < 0 ? 0 : -1) + resultados.length) % resultados.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const rodillo = resultados[activa] ?? (texto.trim() && resultados.length === 1 ? resultados[0] : undefined);
      if (rodillo) elegir(rodillo);
    } else if (event.key === "Escape" && abierto) {
      event.stopPropagation();
      cerrar();
    }
  };

  if (valor && !cambiando) return <div className="min-w-0" role="group" aria-label={etiqueta}>
    <span className={claseEtiqueta}>{etiqueta}</span>
    <div className={`${claseCampo} flex items-center gap-2`}>
      {elegido && <Maquina nombre={elegido.maquina} />}{" "}
      <span className="min-w-0 flex-1 truncate font-semibold">{elegido?.identificacion ?? (por === "codigo" ? valor : "Rodillo guardado")}</span>
      <button type="button" onClick={() => setCambiando(true)} aria-label={`Cambiar ${etiqueta.toLowerCase()}`} className="shrink-0 text-xs font-semibold text-blue-600 underline">Cambiar</button>
      {quitable && <button type="button" onClick={() => onCambio(null)} aria-label={`Quitar ${etiqueta.toLowerCase()}`} className="shrink-0 text-xs font-semibold text-slate-500 underline">Quitar</button>}
    </div>
    {elegido && <p className={`mt-1 text-xs ${elegido.sirve ? "text-muted-foreground" : "text-amber-700"}`}>{elegido.sirve ? "" : "No recomendado: "}{elegido.detalle}{elegido.observaciones && `. ${elegido.observaciones}`}</p>}
    {elegido && maquina && elegido.maquina !== maquina && <p role="alert" className="mt-1 text-xs font-medium text-amber-700">La cara A usa la máquina {maquina}. Cambia uno de los dos.</p>}
    {!elegido && por === "codigo" && rodillos.length > 0 && <p className="mt-1 text-xs text-amber-700">No está en la lista de rodillos.</p>}
  </div>;

  return <div className="relative min-w-0" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) cerrar(); }}>
    <label htmlFor={id} className={claseEtiqueta}>{etiqueta}</label>
    <input
      id={id} autoFocus={cambiando} className={claseCampo} value={texto} placeholder={ayuda} autoComplete="off"
      role="combobox" aria-expanded={abierto} aria-controls={`${id}-lista`} aria-autocomplete="list"
      aria-activedescendant={activa >= 0 ? `${id}-${activa}` : undefined}
      onFocus={() => setAbierto(true)} onClick={() => setAbierto(true)} onKeyDown={alTeclear}
      onChange={(event) => { setTexto(event.target.value); setActiva(-1); setAbierto(true); }}
    />
    {abierto && <div ref={lista} onMouseDown={(event) => event.preventDefault()} className="absolute left-0 z-30 mt-1 w-full min-w-72 rounded-lg border border-border bg-background p-2 shadow-lg">
      {maquina
        ? <p className="px-1 text-xs text-muted-foreground">Solo {maquina}, la máquina de la cara A</p>
        : <div role="group" aria-label="Máquina" className="flex flex-wrap gap-1">{["", ...maquinas].map((nombre) => <button key={nombre} type="button" aria-pressed={filtro === nombre} onClick={() => { setFiltro(nombre); setActiva(-1); }} className={`rounded px-2 py-1 text-xs font-semibold ${filtro !== nombre ? "text-muted-foreground hover:bg-slate-100" : nombre ? colorMaquina(nombre) : "bg-slate-200 text-slate-800"}`}>{nombre || "Todas"}</button>)}</div>}
      <p aria-live="polite" className={`px-1 py-1.5 text-xs ${texto && repetido ? "font-medium text-amber-700" : "text-muted-foreground"}`}>
        {!resultados.length ? "No hay un rodillo con ese número." : !texto.trim() ? "Primero los más parecidos a la medida" : repetido ? "Ese número está en más de una máquina: elige cuál." : "Elige de la lista"}
      </p>
      <ul id={`${id}-lista`} role="listbox" aria-label={etiqueta} className="max-h-52 overflow-y-auto">
        {resultados.map((rodillo, indice) => <li
          key={rodillo.id} id={`${id}-${indice}`} role="option" aria-selected={indice === activa}
          ref={(fila) => { if (indice === activa) fila?.scrollIntoView?.({ block: "nearest" }); }}
          onClick={() => elegir(rodillo)}
          className={`flex cursor-pointer items-center gap-2 rounded px-1.5 py-2 text-sm hover:bg-slate-100 ${indice === activa ? "bg-slate-100" : ""}`}
        >
          <Maquina nombre={rodillo.maquina} />{" "}
          <span className="shrink-0 font-semibold">{rodillo.identificacion}</span>{" "}
          <span className={`ml-auto text-right text-xs ${rodillo.sirve ? "text-muted-foreground" : "text-amber-700"}`}>{rodillo.detalle}</span>
        </li>)}
      </ul>
    </div>}
    {!abierto && (texto.trim()
      ? <p role="alert" className="mt-1 text-xs font-medium text-amber-700">Falta elegir: «{texto.trim()}» no se guarda hasta que lo selecciones de la lista.</p>
      : sugeridos.length > 0 && <p className="mt-1 text-xs text-muted-foreground">Sugeridos: {sugeridos.map((rodillo, indice) => <Fragment key={rodillo.id}>{indice > 0 && ", "}<button type="button" title={rodillo.detalle} onClick={() => elegir(rodillo)} className="font-semibold text-blue-600 underline">{rodillo.maquina} {rodillo.identificacion}</button></Fragment>)}</p>)}
  </div>;
}
