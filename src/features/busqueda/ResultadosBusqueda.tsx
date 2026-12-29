import { useEffect, useRef, useState, type ReactNode } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { FileText, Package, ShoppingCart, UserRound } from "lucide-react";
import { Link } from "react-router-dom";

import { api } from "@/api/api.config";

interface Encontrado {
  clientes: Array<{ id: number; nombre: string; documento: string; ejecutivo: string }>;
  ofertas: Array<{ id: number; solicitud: number; version: number | null; numero: string; cliente: string; estado: string; moneda: string; total: string | null }>;
  pedidos: Array<{ id: number; numero: string; cliente: string; estado: string }>;
  productos: Array<{ id: number; codigo: string; nombre: string; homologado: boolean }>;
}

export interface Resultado {
  clave: string;
  ruta: string;
  icono: ReactNode;
  titulo: string;
  detalle?: string;
  estado?: string;
}

export interface PaginaBusqueda {
  id: string;
  label: string;
  href: string;
  icon?: ReactNode;
}

const MINIMO = 2;
const ICONO = "size-5";
/** Sin tildes ni mayúsculas: «produccion» encuentra «Producción». */
const plano = (texto: string) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
const juntar = (...partes: Array<string | null | undefined | false>) => partes.filter(Boolean).join(" · ");
const importe = (moneda: string, total: string) =>
  `${moneda === "BOB" ? "Bs" : moneda} ${Number(total).toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function agrupar(paginas: PaginaBusqueda[], trabajos: Resultado[], datos?: Encontrado): Array<[string, Resultado[]]> {
  const grupos: Array<[string, Resultado[]]> = [
    ["Ir a", paginas.map((item) => ({ clave: `pagina-${item.id}`, ruta: item.href, icono: item.icon, titulo: item.label }))],
    ["Trabajos", trabajos],
    ["Clientes", (datos?.clientes ?? []).map((item) => ({
      clave: `cliente-${item.id}`, ruta: `/clientes/${item.id}`, icono: <UserRound className={ICONO} />,
      titulo: item.nombre, detalle: juntar(item.documento, item.ejecutivo && `Ejecutivo: ${item.ejecutivo}`),
    }))],
    ["Ofertas", (datos?.ofertas ?? []).map((item) => ({
      clave: `oferta-${item.id}`, ruta: `/requerimientos/${item.solicitud}${item.version ? `?version=${item.version}` : ""}`,
      icono: <FileText className={ICONO} />, titulo: item.numero,
      detalle: juntar(item.cliente, item.total !== null && importe(item.moneda, item.total)), estado: item.estado,
    }))],
    ["Pedidos", (datos?.pedidos ?? []).map((item) => ({
      clave: `pedido-${item.id}`, ruta: `/pedido?pedido=${item.id}`, icono: <ShoppingCart className={ICONO} />,
      titulo: item.numero, detalle: item.cliente, estado: item.estado,
    }))],
    ["Productos", (datos?.productos ?? []).map((item) => ({
      clave: `producto-${item.id}`, ruta: `/productos?producto=${item.id}`, icono: <Package className={ICONO} />,
      titulo: item.nombre, detalle: item.codigo, estado: item.homologado ? "Homologado" : undefined,
    }))],
  ];
  return grupos.filter(([, items]) => items.length > 0);
}

/** Lo que encuentra el buscador de la barra superior. Son enlaces: así avisan si hay cambios sin guardar. */
export default function ResultadosBusqueda({ texto, paginas, trabajos = [], avisoTrabajos, onElegir }: {
  texto: string;
  /** Pantallas del menú que ve este usuario. */
  paginas: PaginaBusqueda[];
  /** Órdenes de trabajo que coinciden, y un aviso si faltan. */
  trabajos?: Resultado[];
  avisoTrabajos?: string;
  onElegir: () => void;
}) {
  const termino = texto.trim();
  const [consulta, setConsulta] = useState(termino);
  const [elegida, setElegida] = useState({ termino, posicion: 0 });
  /** Cada búsqueda abre la pantalla de cero, aunque ya se esté en ella. */
  const [marca] = useState(() => Date.now());
  const lista = useRef<HTMLDivElement>(null);

  // Busca al hacer una pausa, no en cada letra.
  useEffect(() => {
    const espera = window.setTimeout(() => setConsulta(termino), 250);
    return () => window.clearTimeout(espera);
  }, [termino]);

  const alcanza = termino.length >= MINIMO;
  const { data, isPlaceholderData, isFetching, isError } = useQuery({
    queryKey: ["busqueda", consulta],
    queryFn: ({ signal }) => api.get<Encontrado>("/comercial/busqueda/", { params: { q: consulta }, signal }),
    enabled: consulta.length >= MINIMO,
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
  const buscando = alcanza && (consulta !== termino || isPlaceholderData || (isFetching && !data));
  const grupos = alcanza
    ? agrupar(paginas.filter((item) => plano(item.label).includes(plano(termino))).slice(0, 5), trabajos, isError ? undefined : data)
    : [];
  const total = grupos.reduce((suma, [, items]) => suma + items.length, 0);
  // Con otro texto se vuelve al primero.
  const posicion = elegida.termino === termino ? Math.min(elegida.posicion, Math.max(total - 1, 0)) : 0;

  useEffect(() => {
    const alPulsar = (event: KeyboardEvent) => {
      const enlaces = lista.current?.querySelectorAll("a");
      if (!enlaces?.length) return;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const siguiente = (posicion + (event.key === "ArrowDown" ? 1 : -1) + enlaces.length) % enlaces.length;
        setElegida({ termino, posicion: siguiente });
        enlaces[siguiente].scrollIntoView?.({ block: "nearest" });
      } else if (event.key === "Enter" && event.target instanceof HTMLInputElement && !buscando) {
        // Mientras busca, la lista todavía es la del texto anterior.
        event.preventDefault();
        enlaces[posicion]?.click();
      }
    };
    window.addEventListener("keydown", alPulsar);
    return () => window.removeEventListener("keydown", alPulsar);
  }, [buscando, posicion, termino]);

  let orden = -1;
  return <>
    <div ref={lista} className="max-h-[60dvh] overflow-y-auto p-2">
      {!alcanza && <p className="px-2 py-3 text-sm text-muted-foreground">Escribe el nombre de un cliente, el número de una OT, oferta o pedido, un producto o una pantalla del menú.</p>}
      {grupos.map(([nombre, items]) => <section key={nombre} aria-label={nombre} className="mb-1">
        <h3 className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">{nombre}</h3>
        {items.map((item) => {
          const lugar = ++orden;
          const activa = lugar === posicion;
          return <Link
            key={item.clave} to={item.ruta} state={{ busqueda: marca }} data-activa={activa || undefined}
            onMouseMove={() => { if (!activa) setElegida({ termino, posicion: lugar }); }}
            onClick={(event) => { if (!event.ctrlKey && !event.metaKey && !event.shiftKey) onElegir(); }}
            className={`flex items-center gap-3 rounded-md px-2 py-2 ${activa ? "bg-primary/10" : ""}`}
          >
            <span className="shrink-0 text-muted-foreground">{item.icono}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-foreground">{item.titulo}</span>
              {item.detalle && <span className="block truncate text-xs text-muted-foreground">{item.detalle}</span>}
            </span>
            {item.estado && <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground first-letter:uppercase">{item.estado}</span>}
          </Link>;
        })}
      </section>)}
      {alcanza && avisoTrabajos && <p className="px-2 py-2 text-xs text-muted-foreground">{avisoTrabajos}</p>}
      <p role="status" className={alcanza && (buscando || isError || total === 0) ? "px-2 py-3 text-sm text-muted-foreground" : "sr-only"}>
        {!alcanza ? "" : buscando ? "Buscando…" : isError ? "No se pudo buscar en clientes, ofertas, pedidos y productos. Inténtalo de nuevo." : total === 0 ? `No se encontró nada con «${termino}».` : `${total} resultados`}
      </p>
    </div>
    <p className="hidden border-t border-border px-4 py-2 text-xs text-muted-foreground md:block">↑ ↓ para moverse · Enter para abrir · Esc para cerrar</p>
  </>;
}
