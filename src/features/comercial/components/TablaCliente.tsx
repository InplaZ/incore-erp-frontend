import { useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import Pagination from "@/components/ui/Pagination";

interface Props<T> {
  /** Una columna vacía es la de los botones. */
  columnas: string[];
  items: T[];
  /** Las celdas `<td>` de cada fila. */
  fila: (item: T) => ReactNode;
  /** Tocar cualquier parte de la fila, salvo sus botones y enlaces. */
  onFila?: (item: T) => void;
  /** Texto en el que busca la tabla cuando ya tiene toda la lista. */
  textoBusqueda?: (item: T) => string;
  placeholder: string;
  porPagina?: number;
  cargando?: boolean;
  vacio: ReactNode;
  filtros?: ReactNode;
  /** Al cambiar de grupo se vuelve a la primera página. */
  grupo?: string;
  /** Lo que se lee cuando la búsqueda o el filtro no encuentran nada. */
  sinResultados?: ReactNode;
  /** Cuando la búsqueda y la página se resuelven fuera: en el servidor o en la propia pantalla. */
  servidor?: { total: number; pagina: number; onPagina: (pagina: number) => void; busqueda: string; onBusqueda: (texto: string) => void; filtrado: boolean };
}

const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Tabla con buscador y páginas: listas de la ficha del cliente y Mi agenda. */
export default function TablaCliente<T extends { id: number | string }>({ columnas, items, fila, onFila, textoBusqueda, placeholder, porPagina = 10, cargando = false, vacio, filtros, grupo, sinResultados = "No hay resultados para esta búsqueda.", servidor }: Props<T>) {
  const [busquedaLocal, setBusquedaLocal] = useState("");
  const [paginaLocal, setPaginaLocal] = useState(1);
  const [grupoVisto, setGrupoVisto] = useState(grupo);
  if (grupo !== grupoVisto) { setGrupoVisto(grupo); setPaginaLocal(1); }

  const busqueda = servidor?.busqueda ?? busquedaLocal;
  const encontrados = servidor || !textoBusqueda ? items : items.filter((item) => normalizar(textoBusqueda(item)).includes(normalizar(busquedaLocal.trim())));
  const total = servidor?.total ?? encontrados.length;
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  const pagina = Math.min(servidor?.pagina ?? paginaLocal, paginas);
  const visibles = servidor ? items : encontrados.slice((pagina - 1) * porPagina, pagina * porPagina);
  const filtrado = servidor ? servidor.filtrado : busqueda.trim() !== "";
  // Con pocos registros el buscador solo ocuparía lugar.
  const conBuscador = filtrado || busqueda !== "" || filtros !== undefined || (servidor ? total : items.length) > porPagina;

  if (!cargando && total === 0 && !filtrado) return <>{vacio}</>;

  const buscar = (texto: string) => {
    if (servidor) servidor.onBusqueda(texto);
    else { setBusquedaLocal(texto); setPaginaLocal(1); }
  };

  return (
    <>
      {conBuscador && (
        <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
          <label className="relative min-w-48 max-w-sm flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input type="search" value={busqueda} onChange={(event) => buscar(event.target.value)} placeholder={placeholder} aria-label={placeholder} className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm text-foreground" />
          </label>
          {filtros}
        </div>
      )}
      <div className="relative overflow-x-auto">
        <table className="w-full text-left text-sm text-foreground">
          <thead className="bg-muted/50 text-xs text-muted-foreground">
            <tr>{columnas.map((columna) => <th key={columna} scope="col" className="whitespace-nowrap px-4 py-2.5 font-medium">{columna || <span className="sr-only">Acciones</span>}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-border">
            {cargando || visibles.length === 0
              ? <tr><td colSpan={columnas.length} className="px-4 py-10 text-center text-muted-foreground">{cargando ? "Cargando…" : sinResultados}</td></tr>
              : visibles.map((item) => (
                <tr
                  key={item.id}
                  onClick={onFila && ((event) => { if (event.currentTarget.contains(event.target as Node) && !(event.target as HTMLElement).closest("button, a, [role=dialog]")) onFila(item); })}
                  className={`transition-colors hover:bg-secondary/40 ${onFila ? "cursor-pointer" : ""}`}
                >
                  {fila(item)}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {!cargando && paginas > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-xs text-muted-foreground">
          <span>{(pagina - 1) * porPagina + 1}–{Math.min(pagina * porPagina, total)} de {total}</span>
          <div><Pagination page={pagina} totalPages={paginas} onPageChange={servidor?.onPagina ?? setPaginaLocal} showFirstLast={false} /></div>
        </div>
      )}
    </>
  );
}
