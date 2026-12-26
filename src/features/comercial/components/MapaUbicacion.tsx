import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ExternalLink, MapPin, Search, X } from "lucide-react";
import type { UbicacionCuentaComercialCreate } from "../comercial.types";
import {
  CIUDADES,
  DEPARTAMENTOS,
  aCoordenadas,
  aPunto,
  cargarServicioMapa,
  departamentoDeCiudad,
  enlaceGoogleMaps,
  estaCerca,
  leerCoordenadas,
  vistaInicial,
  type DatosDireccion,
  type Lienzo,
  type Lugar,
  type Punto,
  type ServicioMapa,
} from "../utils/mapa";

type DatosUbicacion = Pick<UbicacionCuentaComercialCreate, "latitud" | "longitud" | "direccion" | "ciudad" | "departamento">;

const botonSecundario = "inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground hover:bg-secondary";
const CAMPOS = ["direccion", "ciudad", "departamento"] as const;

export const EnlaceGoogleMaps = ({ punto }: { punto: Punto }) => (
  <a href={enlaceGoogleMaps(punto)} target="_blank" rel="noreferrer" className={botonSecundario}>
    <ExternalLink className="h-3.5 w-3.5" />Abrir en Google Maps
  </a>
);

/** Sugiere ciudades al escribir y, si la reconoce, completa su departamento. */
export function CampoCiudad({ value, className, onChange }: {
  value: Pick<DatosUbicacion, "ciudad" | "departamento">;
  className: string;
  onChange: (cambios: Partial<DatosUbicacion>) => void;
}) {
  const id = useId();
  const sugeridas = [...CIUDADES].sort((una, otra) => Number(otra.departamento === value.departamento) - Number(una.departamento === value.departamento));
  return <>
    <input
      list={id}
      autoComplete="off"
      className={className}
      value={value.ciudad}
      onChange={(e) => {
        const departamento = departamentoDeCiudad(e.target.value);
        onChange({ ciudad: e.target.value, ...(departamento && { departamento }) });
      }}
    />
    <datalist id={id}>{sugeridas.map(({ nombre, departamento }) => <option key={nombre} value={nombre} label={nombreDepartamento(departamento)} />)}</datalist>
  </>;
}

/** Ventana amplia para el mapa. Va fuera del formulario que la abre, por encima de otros modales. */
export function ModalMapa({ titulo, onCerrar, pie, children }: { titulo: string; onCerrar: () => void; pie: ReactNode; children: ReactNode }) {
  const id = useId();
  const ventana = useRef<HTMLElement>(null);
  const cerrar = useRef(onCerrar);
  useEffect(() => { cerrar.current = onCerrar; });

  useEffect(() => {
    const anterior = document.activeElement;
    ventana.current?.focus();
    const alPulsar = (evento: KeyboardEvent) => { if (evento.key === "Escape") cerrar.current(); };
    document.addEventListener("keydown", alPulsar);
    return () => {
      document.removeEventListener("keydown", alPulsar);
      if (anterior instanceof HTMLElement) anterior.focus();
    };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-2 backdrop-blur-sm sm:p-5">
      <section ref={ventana} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id} style={{ height: "94vh" }} className="flex w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl outline-none">
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-6">
          <h2 id={id} className="flex min-w-0 items-center gap-2 text-base font-bold text-foreground"><MapPin className="h-5 w-5 shrink-0 text-primary" /><span className="truncate">{titulo}</span></h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar mapa" className="rounded-lg p-2 text-muted-foreground hover:bg-secondary"><X className="h-5 w-5" /></button>
        </header>
        {children}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 sm:px-6">{pie}</footer>
      </section>
    </div>,
    document.body,
  );
}

/** Mapa con un pin; ocupa todo el alto disponible. Sin `onMover` es solo de consulta. */
export function Mapa({ punto, departamento, onMover }: {
  punto: Punto | null;
  departamento: UbicacionCuentaComercialCreate["departamento"] | "";
  onMover?: (punto: Punto) => void;
}) {
  const contenedor = useRef<HTMLDivElement>(null);
  const lienzo = useRef<Lienzo | null>(null);
  const actual = useRef({ punto, departamento, onMover });
  const [estado, setEstado] = useState<"cargando" | "listo" | "error">("cargando");
  const lat = punto?.lat;
  const lng = punto?.lng;

  useEffect(() => { actual.current = { punto, departamento, onMover }; });

  useEffect(() => {
    let vigente = true;
    let creado: Lienzo | null = null;
    cargarServicioMapa()
      .then(async (servicio) => {
        if (!vigente || !contenedor.current) return;
        const inicio = actual.current;
        creado = await servicio.crearLienzo(contenedor.current, {
          ...vistaInicial(inicio.punto, inicio.departamento),
          punto: inicio.punto,
          alMover: inicio.onMover && ((nuevo) => actual.current.onMover?.(nuevo)),
        });
        if (!vigente) {
          creado.destruir();
          return;
        }
        lienzo.current = creado;
        // El punto pudo cambiar mientras el mapa cargaba.
        creado.mover(actual.current.punto);
        setEstado("listo");
      })
      .catch(() => { if (vigente) setEstado("error"); });
    return () => {
      vigente = false;
      lienzo.current = null;
      creado?.destruir();
    };
  }, []);

  useEffect(() => {
    lienzo.current?.mover(lat === undefined || lng === undefined ? null : { lat, lng });
  }, [lat, lng]);

  if (estado === "error") {
    return <p role="alert" className="m-4 flex-1 text-sm text-destructive">No se pudo cargar el mapa. Revisa tu conexión; puedes guardar la dirección sin el pin.</p>;
  }
  return (
    <div className="relative isolate min-h-0 flex-1 bg-secondary">
      <div ref={contenedor} role="region" aria-label="Mapa de la ubicación" className="h-full w-full" />
      {estado === "cargando" && <p className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">Cargando mapa…</p>}
    </div>
  );
}

const nombreDepartamento = (codigo: string) => DEPARTAMENTOS.find((item) => item.codigo === codigo)?.nombre;
const textoDireccion = (datos: DatosDireccion) => [datos.direccion, datos.ciudad, nombreDepartamento(datos.departamento)].filter(Boolean).join(" · ");
const tieneDatos = (datos: DatosDireccion | null | undefined): datos is DatosDireccion => !!datos && CAMPOS.some((campo) => datos[campo]);

/** Si el servicio no responde, se puede confirmar el pin sin la dirección. */
const conLimite = <T,>(consulta: Promise<T>) => Promise.race([
  consulta,
  new Promise<never>((_, fallo) => setTimeout(() => fallo(new Error("Sin respuesta")), 8000)),
]);

/** Nada cambia en el formulario hasta que se confirma. */
function ElegirPunto({ inicial, busqueda, departamento, onCerrar, onConfirmar }: {
  inicial: Punto | null;
  /** Lo ya escrito en el formulario, listo para buscarlo. */
  busqueda: string;
  departamento: DatosUbicacion["departamento"];
  onCerrar: () => void;
  onConfirmar: (punto: Punto, datos: DatosDireccion | null) => void;
}) {
  const [servicio, setServicio] = useState<ServicioMapa | null>(null);
  const [punto, setPunto] = useState(inicial);
  const [datos, setDatos] = useState<DatosDireccion | null>(null);
  const [aproximada, setAproximada] = useState(false);
  const [obteniendo, setObteniendo] = useState(false);
  const [texto, setTexto] = useState(busqueda);
  const [buscando, setBuscando] = useState(false);
  const [lugares, setLugares] = useState<Lugar[]>([]);
  const [aviso, setAviso] = useState("");
  /** Descarta la respuesta de un pin anterior. */
  const turno = useRef(0);
  /** Última dirección segura, por si se ajusta el pin y el servicio no responde. */
  const conocida = useRef<{ punto: Punto; datos: DatosDireccion } | null>(null);

  useEffect(() => {
    let vigente = true;
    // Si falla, el propio mapa muestra el error.
    cargarServicioMapa().then((cargado) => { if (vigente) setServicio(cargado); }).catch(() => undefined);
    return () => { vigente = false; };
  }, []);

  const marcar = async (nuevo: Punto, conocidos?: DatosDireccion) => {
    const mio = ++turno.current;
    setPunto(nuevo);
    setLugares([]);
    setAviso("");
    setDatos(tieneDatos(conocidos) ? conocidos : null);
    setAproximada(false);
    setObteniendo(false);
    if (tieneDatos(conocidos)) conocida.current = { punto: nuevo, datos: conocidos };
    if (tieneDatos(conocidos) || !servicio?.direccionDe) return;
    setObteniendo(true);
    try {
      const encontrados = await conLimite(servicio.direccionDe(nuevo));
      if (mio !== turno.current || !tieneDatos(encontrados)) return;
      conocida.current = { punto: nuevo, datos: encontrados };
      setDatos(encontrados);
    } catch {
      if (mio !== turno.current) return;
      if (conocida.current && estaCerca(conocida.current.punto, nuevo)) {
        setDatos(conocida.current.datos);
        setAproximada(true);
        return;
      }
      setAviso("El pin está marcado, pero no se pudo obtener su dirección. Confirma y escríbela en el formulario.");
    } finally {
      if (mio === turno.current) setObteniendo(false);
    }
  };

  const buscar = async () => {
    const consulta = texto.trim();
    if (!consulta || buscando) return;
    setAviso("");
    setLugares([]);
    const pegado = leerCoordenadas(consulta);
    if (pegado) {
      void marcar(pegado);
      return;
    }
    if (/^https?:/i.test(consulta)) {
      setAviso("Ese enlace no trae las coordenadas. Ábrelo en Google Maps, haz clic derecho sobre el punto, copia las coordenadas y pégalas aquí.");
      return;
    }
    if (!servicio?.buscar) {
      setAviso("Aquí solo se pueden pegar coordenadas o un enlace de Google Maps. También puedes hacer clic en el mapa.");
      return;
    }
    setBuscando(true);
    try {
      const resultados = await servicio.buscar(consulta);
      setLugares(resultados);
      if (!resultados.length) setAviso("No se encontró ese lugar. Prueba con la zona o la calle, o marca el punto en el mapa.");
    } catch {
      setAviso("No se pudo buscar en este momento. Puedes marcar el punto en el mapa.");
    } finally {
      setBuscando(false);
    }
  };

  const ayudaBusqueda = servicio?.buscar ? "Busca una empresa, calle o zona, o pega coordenadas" : "Pega coordenadas o un enlace de Google Maps";

  return (
    <ModalMapa
      titulo="Ubicación en el mapa"
      onCerrar={onCerrar}
      pie={<>
        <p role="status" className="min-w-0 flex-1 basis-60 text-xs text-muted-foreground">
          {!punto ? "Haz clic en el mapa para poner el pin."
            : obteniendo ? "Obteniendo la dirección…"
              : datos ? <><span className="font-semibold text-foreground">{textoDireccion(datos)}</span><br />{aproximada ? "Dirección aproximada: revísala después de confirmar." : "Arrastra el pin para ajustar el punto exacto."}</>
                : "Pin marcado. Arrástralo para ajustar el punto exacto."}
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={onCerrar} className="rounded-lg border border-border px-4 py-2.5 text-sm font-semibold text-foreground">Cancelar</button>
          <button type="button" disabled={!punto || obteniendo} onClick={() => { if (punto) onConfirmar(punto, datos); }} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">Confirmar ubicación</button>
        </div>
      </>}
    >
      <div className="space-y-2 border-b border-border px-4 py-3 sm:px-6">
        {aviso && <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs text-destructive">{aviso}</p>}
        <div className="flex gap-2">
          <input
            aria-label={ayudaBusqueda}
            placeholder={ayudaBusqueda}
            className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") void buscar(); }}
          />
          <button type="button" className={botonSecundario} disabled={buscando} onClick={() => void buscar()}>
            <Search className="h-3.5 w-3.5" />{buscando ? "Buscando…" : "Buscar"}
          </button>
        </div>
        {lugares.length > 0 && <ul aria-label="Resultados" className="max-h-44 divide-y divide-border overflow-y-auto rounded-lg border border-border bg-background">
          {lugares.map((lugar) => <li key={`${lugar.nombre}|${lugar.punto.lat},${lugar.punto.lng}`}>
            <button type="button" className="w-full px-3 py-2 text-left text-xs text-foreground hover:bg-secondary" onClick={() => void marcar(lugar.punto, lugar.datos)}>{lugar.nombre}</button>
          </li>)}
        </ul>}
      </div>
      <Mapa punto={punto} departamento={departamento} onMover={(nuevo) => void marcar(nuevo)} />
    </ModalMapa>
  );
}

/** Marca una ubicación con un pin y completa la dirección sin pisar lo que ya se escribió. */
export default function SelectorUbicacion({ value, onChange }: {
  value: DatosUbicacion;
  onChange: (cambios: Partial<DatosUbicacion>) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [encontrada, setEncontrada] = useState<{ latitud: string; longitud: string; datos: DatosDireccion } | null>(null);
  /** Dirección que completó el mapa: si nadie la editó, se actualiza al cambiar el pin. */
  const [automatica, setAutomatica] = useState("");

  const punto = aPunto(value.latitud, value.longitud);
  const datosMapa = encontrada && encontrada.latitud === value.latitud && encontrada.longitud === value.longitud ? encontrada.datos : null;
  const difiere = datosMapa && CAMPOS.some((campo) => datosMapa[campo] && datosMapa[campo] !== value[campo]);
  const escrito = [value.direccion, value.ciudad, nombreDepartamento(value.departamento)].filter((texto, i, todos) => texto && todos.indexOf(texto) === i).join(", ");

  const completar = (datos: DatosDireccion, permitido: (campo: (typeof CAMPOS)[number]) => boolean) => {
    const cambios = Object.fromEntries(CAMPOS.filter((campo) => datos[campo] && permitido(campo)).map((campo) => [campo, datos[campo]])) as Partial<DatosUbicacion>;
    if (cambios.direccion) setAutomatica(cambios.direccion);
    return cambios;
  };

  const confirmar = (elegido: Punto, datos: DatosDireccion | null) => {
    const coordenadas = aCoordenadas(elegido);
    setAbierto(false);
    setEncontrada(datos && { ...coordenadas, datos });
    // Departamento y ciudad siguen al pin; la dirección escrita a mano se respeta.
    onChange({ ...coordenadas, ...(datos && completar(datos, (campo) => campo !== "direccion" || !value.direccion || value.direccion === automatica)) });
  };

  const ventana = abierto && <ElegirPunto inicial={punto} busqueda={punto ? "" : escrito} departamento={value.departamento} onCerrar={() => setAbierto(false)} onConfirmar={confirmar} />;

  if (!punto) {
    return (
      <>
        <button type="button" aria-label="Marcar en el mapa" onClick={() => setAbierto(true)} className="flex w-full items-center gap-3 rounded-lg border border-dashed border-primary/40 bg-primary/5 px-4 py-3 text-left transition hover:bg-primary/10">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground"><MapPin className="h-5 w-5" /></span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-foreground">Marcar en el mapa</span>
            <span className="block text-xs text-muted-foreground">Busca el lugar y se completa la dirección. También puedes escribirla abajo.</span>
          </span>
        </button>
        {ventana}
      </>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-border bg-secondary/20 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <MapPin className="h-4 w-4 text-primary" />Punto marcado en el mapa
        </p>
        <div className="flex flex-wrap gap-2">
          <EnlaceGoogleMaps punto={punto} />
          <button type="button" className={botonSecundario} onClick={() => onChange({ latitud: null, longitud: null })}>Quitar pin</button>
          <button type="button" className={botonSecundario} onClick={() => setAbierto(true)}>Ver o mover el pin</button>
        </div>
      </div>
      {difiere && datosMapa && <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>Según el mapa: {textoDireccion(datosMapa)}</span>
        <button type="button" className={botonSecundario} onClick={() => onChange(completar(datosMapa, () => true))}>Usar la dirección del mapa</button>
      </div>}
      {ventana}
    </div>
  );
}
