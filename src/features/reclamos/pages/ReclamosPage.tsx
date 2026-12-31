/**
 * Reclamos de clientes: qué hay que atender, qué está en proceso y qué terminó.
 * Los filtros quedan en la dirección de la página para no perderlos al volver de un reclamo.
 */

import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { BarChart3, ListChecks, Plus, X } from "lucide-react";

import { useAuthStore } from "@/app/store/auth.store";
import Toast from "@/components/ui/Toast";
import TablaCliente from "@/features/comercial/components/TablaCliente";
import { formatDate } from "@/features/comercial/utils/comercial.formatters";

import { PRIMARIO, SECUNDARIO } from "../components/estilos";
import { EtiquetaEstado, EtiquetaPrioridad } from "../components/Etiquetas";
import MotivosModal from "../components/MotivosModal";
import ReclamoModal from "../components/ReclamoModal";
import { useCategoriasReclamo, useReclamos } from "../reclamos.hooks";
import { DIRIGIDOS, PASOS, PRIORIDADES } from "../reclamos.model";
import type { DirigidoA, Reclamo } from "../reclamos.types";

const POR_PAGINA = 10;
const VISTAS = [
  { valor: "por_atender", nombre: "Por atender", ayuda: "Los de tus clientes y los que esperan algo de ti", params: { por_atender: "true" }, vacio: "No tienes reclamos por atender." },
  { valor: "en_proceso", nombre: "En proceso", ayuda: "Todos los que siguen abiertos", params: { terminados: "false" }, vacio: "No hay reclamos abiertos." },
  { valor: "terminados", nombre: "Terminados", ayuda: "Cerrados, no procedentes y anulados", params: { terminados: "true" }, vacio: "Todavía no hay reclamos terminados." },
];
const ATIENDEN = ["add_reclamo", "investigar_reclamo", "investigar_reclamo_atencion", "gestionar_investigacion_reclamo", "solucionar_reclamo"];
const CELDA = "px-4 py-3 align-top";
const FILTRO = "rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground";

export default function ReclamosPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const puedeRegistrar = useAuthStore((state) => state.hasPermission("add_reclamo"));
  const atiende = useAuthStore((state) => ATIENDEN.some((permiso) => state.hasPermission(permiso)));
  const usuario = useAuthStore((state) => state.user?.id ?? null);
  const cambiaMotivos = useAuthStore((state) => state.hasPermission("gestionar_investigacion_reclamo"));
  const { data: categorias = [] } = useCategoriasReclamo();
  const [editandoMotivos, setEditandoMotivos] = useState(false);
  const [creando, setCreando] = useState(false);
  const [registrado, setRegistrado] = useState<Reclamo | null>(null);

  // Cualquiera puede recibir una tarea, pero a quien no atiende reclamos le sirve más empezar por todos.
  const vista = VISTAS.find((item) => item.valor === params.get("ver")) ?? VISTAS[atiende ? 0 : 1];
  const buscar = params.get("buscar") ?? "";
  const categoria = params.get("categoria") ?? "";
  const prioridad = params.get("prioridad") ?? "";
  const cliente = params.get("cliente") ?? "";
  const pagina = Math.max(1, Number(params.get("pagina")) || 1);

  // Se busca al dejar de escribir, no con cada letra.
  const [texto, setTexto] = useState(buscar);
  const espera = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(espera.current), []);

  const cambiar = (cambios: Record<string, string>) => setParams((actuales) => {
    const nuevos = new URLSearchParams(actuales);
    Object.entries({ pagina: "", ...cambios }).forEach(([clave, valor]) => (valor ? nuevos.set(clave, valor) : nuevos.delete(clave)));
    return nuevos;
  }, { replace: true });
  const escribir = (nuevo: string) => {
    setTexto(nuevo);
    window.clearTimeout(espera.current);
    espera.current = window.setTimeout(() => cambiar({ buscar: nuevo.trim() }), 300);
  };
  const elegirVista = (valor: string) => {
    window.clearTimeout(espera.current);
    setTexto("");
    cambiar({ ver: valor, buscar: "" });
  };

  // Al buscar se mira en todos: no hace falta saber en qué grupo está.
  const buscando = buscar !== "";
  const { data, isLoading, isError, isPlaceholderData, refetch } = useReclamos({
    ...(buscando ? { search: buscar } : vista.params),
    ...(categoria && { categoria }), ...(prioridad && { prioridad }), ...(cliente && { cuenta_comercial: cliente }),
    page: pagina, page_size: POR_PAGINA,
  });
  const reclamos = data?.results ?? [];
  const filtrado = buscando || Boolean(categoria || prioridad || cliente);

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Reclamos</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">Lo que reclamaron los clientes y en qué va cada caso.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/reclamos/indicadores" className={SECUNDARIO}><BarChart3 className="h-4 w-4 shrink-0" />Indicadores</Link>
          {cambiaMotivos && <button type="button" onClick={() => setEditandoMotivos(true)} className={SECUNDARIO}><ListChecks className="h-4 w-4 shrink-0" />Motivos</button>}
          {puedeRegistrar && <button type="button" onClick={() => setCreando(true)} className={PRIMARIO}><Plus className="h-4 w-4 shrink-0" />Registrar reclamo</button>}
        </div>
      </div>

      <section className="rounded-xl border border-border bg-card">
        <div role="group" aria-label="Filtrar reclamos" className="flex overflow-x-auto border-b border-border px-2">
          {VISTAS.map((item) => (
            <PestañaVista key={item.valor} vista={item} activa={!buscando && vista.valor === item.valor} onClick={() => elegirVista(item.valor)} />
          ))}
        </div>
        {isError ? (
          <div className="flex flex-col items-center gap-3 px-5 py-12 text-center text-sm">
            <span role="alert" className="text-destructive">No se pudieron cargar los reclamos.</span>
            <button type="button" onClick={() => void refetch()} className="rounded-md border border-border px-3 py-2 font-medium text-foreground hover:bg-secondary">Reintentar</button>
          </div>
        ) : (
          <div className={isPlaceholderData ? "opacity-60" : undefined}>
            <TablaCliente
              columnas={["Reclamo", "Cliente", "Producto o pedido", "Estado", "Le toca a", "A cargo de"]}
              items={reclamos}
              cargando={isLoading}
              porPagina={POR_PAGINA}
              placeholder="Buscar número, cliente, pedido o texto"
              servidor={{ total: data?.count ?? 0, pagina, onPagina: (nueva) => cambiar({ pagina: String(nueva) }), busqueda: texto, onBusqueda: escribir, filtrado: true }}
              vacio={null}
              sinResultados={filtrado ? "No hay reclamos con esos datos." : vista.vacio}
              onFila={(item) => navigate(`/reclamos/${item.id}`)}
              filtros={<>
                <select aria-label="Categoría" value={categoria} onChange={(event) => cambiar({ categoria: event.target.value })} className={FILTRO}>
                  <option value="">Todas las categorías</option>
                  {(Object.keys(DIRIGIDOS) as DirigidoA[]).map((dirigido) => (
                    <optgroup key={dirigido} label={DIRIGIDOS[dirigido].nombre}>
                      {categorias.filter((item) => item.dirigido_a === dirigido).map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
                    </optgroup>
                  ))}
                </select>
                <select aria-label="Prioridad" value={prioridad} onChange={(event) => cambiar({ prioridad: event.target.value })} className={FILTRO}>
                  <option value="">Toda prioridad</option>
                  {Object.entries(PRIORIDADES).map(([valor, nombre]) => <option key={valor} value={valor}>{nombre}</option>)}
                </select>
                {cliente && <button type="button" onClick={() => cambiar({ cliente: "" })} className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-foreground">{reclamos[0]?.cliente_nombre ?? "Un cliente"}<X className="h-3 w-3" /></button>}
              </>}
              fila={(item) => (
                <>
                  <td className={CELDA}>
                    <Link to={`/reclamos/${item.id}`} className="font-medium text-primary hover:underline">{item.numero}</Link>
                    <p className="mt-0.5 text-foreground">{item.motivo_label}</p>
                    <p className="mt-0.5 whitespace-nowrap text-xs text-muted-foreground">Reclamó el {formatDate(item.fecha_reclamo)}</p>
                  </td>
                  <td className={CELDA}><Link to={`/clientes/${item.cuenta_comercial}`} className="break-words font-medium hover:text-primary hover:underline">{item.cliente_nombre}</Link></td>
                  <td className={CELDA}>
                    {item.producto_nombre && <p className="break-words">{item.producto_nombre}</p>}
                    {item.pedido_numero && <p className="mt-0.5 text-xs text-muted-foreground">{item.pedido_numero}</p>}
                    {!item.producto_nombre && !item.pedido_numero && <span className="text-muted-foreground">{item.dirigido_a === "persona" ? "Contra una persona" : "Sin indicar"}</span>}
                  </td>
                  <td className={CELDA}><span className="flex flex-wrap gap-1"><EtiquetaEstado reclamo={item} /><EtiquetaPrioridad reclamo={item} /></span></td>
                  <td className={CELDA}>
                    {item.turno ? <>
                      <strong className="font-semibold">{item.turno.usuario !== null && item.turno.usuario === usuario ? "Ti" : item.turno.persona}</strong>
                      <p className="mt-0.5 text-xs text-muted-foreground">{item.en_espera ? "Al reanudarlo" : PASOS[item.turno.paso].texto}</p>
                    </> : <span className="text-muted-foreground">Terminado</span>}
                  </td>
                  <td className={CELDA}>
                    {item.ejecutiva_a_cargo?.nombre ?? <span className="text-muted-foreground">Sin asignar</span>}
                    {item.investigador_nombre && item.investigador_nombre !== item.turno?.persona && <p className="mt-0.5 text-xs text-muted-foreground">Investiga: {item.investigador_nombre}</p>}
                  </td>
                </>
              )}
            />
          </div>
        )}
      </section>

      {editandoMotivos && <MotivosModal onClose={() => setEditandoMotivos(false)} />}
      {creando && <ReclamoModal onClose={() => setCreando(false)} onGuardado={(reclamo) => { setCreando(false); setRegistrado(reclamo); }} />}
      {registrado && (
        <Toast
          open title={`${registrado.numero} registrado`}
          description={registrado.ejecutiva_a_cargo ? `Queda a cargo de ${registrado.ejecutiva_a_cargo.nombre}.` : "Podrá atenderlo cualquier ejecutiva comercial."}
          accion={{ texto: "Ver reclamo", onClick: () => navigate(`/reclamos/${registrado.id}`) }}
          onClose={() => setRegistrado(null)}
        />
      )}
    </div>
  );
}

function PestañaVista({ vista, activa, onClick }: { vista: (typeof VISTAS)[number]; activa: boolean; onClick: () => void }) {
  const { data } = useReclamos({ ...vista.params, page_size: 1 });
  return (
    <button type="button" title={vista.ayuda} aria-pressed={activa} onClick={onClick} className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium ${activa ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
      {vista.nombre}<span className="rounded-full bg-secondary px-2 py-0.5 text-xs">{data?.count ?? "–"}</span>
    </button>
  );
}
