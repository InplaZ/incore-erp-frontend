import { useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";

import { useCuentaComercial, useCuentasComerciales, usePedidoConDetalles } from "@/features/comercial/comercial.hooks";
import type { PedidoDetalleVista } from "@/features/comercial/comercial.types";
import VentanaActividad from "@/features/comercial/components/actividades/VentanaActividad";
import BuscadorCliente from "@/features/comercial/components/BuscadorCliente";
import { formatDate } from "@/features/comercial/utils/comercial.formatters";

import { useCategoriasReclamo, useCorregirReclamo, usePedidosDeCliente, usePersonas, useReclamos, useRegistrarReclamo } from "../reclamos.hooks";
import { CANALES, DIRIGIDOS, elegibles, erroresDe, hoy, MAX_ARCHIVOS, PRIORIDADES, UNIDADES } from "../reclamos.model";
import type { CanalReclamo, DatosReclamo, DirigidoA, PrioridadReclamo, Reclamo, UnidadReclamo } from "../reclamos.types";
import BuscadorProducto, { type ProductoElegido } from "./BuscadorProducto";
import { Campo, Lista } from "./controles";
import { AREA, CONTROL, ETIQUETA } from "./estilos";
import SelectorPersona from "./SelectorPersona";
import SelectorArchivos from "./SelectorArchivos";

const nombreDe = (detalle: PedidoDetalleVista) =>
  detalle.producto_version?.nombre || detalle.especificacion_snapshot?.nombre || detalle.especificacion_producto_solicitado_version?.categoria || "Producto";

/**
 * Registra un reclamo o corrige sus datos. Primero se elige si es por un producto o contra una
 * persona: según eso cambian los motivos y lo que se pide.
 * Se monta al abrirse y olvida lo escrito al cerrarse.
 */
export default function ReclamoModal({ reclamo, clienteInicial, pedidoInicial, onClose, onGuardado }: {
  /** Si se indica, se corrige ese reclamo. */
  reclamo?: Reclamo;
  /** Al registrar desde la ficha de un cliente o desde un pedido. */
  clienteInicial?: number;
  pedidoInicial?: { id: number; numero: string };
  onClose: () => void;
  onGuardado: (reclamo: Reclamo) => void;
}) {
  const registrar = useRegistrarReclamo();
  const corregir = useCorregirReclamo();
  const guardando = registrar.isPending || corregir.isPending;

  const [cliente, setCliente] = useState<number | null>(reclamo?.cuenta_comercial ?? clienteInicial ?? null);
  const [dirigido, setDirigido] = useState<DirigidoA | "">(reclamo?.dirigido_a ?? "");
  /** null: todavía no se tocó; al corregir vale la del motivo guardado. */
  const [categoriaTocada, setCategoria] = useState<number | null>(null);
  const [opcion, setOpcion] = useState<number | null>(reclamo?.opcion ?? null);
  const [descripcion, setDescripcion] = useState(reclamo?.descripcion ?? "");
  const [fecha, setFecha] = useState(reclamo?.fecha_reclamo ?? hoy());
  const [canal, setCanal] = useState<CanalReclamo | "">(reclamo?.canal ?? "");
  const [pedido, setPedido] = useState<number | null>(reclamo?.pedido ?? pedidoInicial?.id ?? null);
  const pedidoFijado = reclamo?.pedido ? { id: reclamo.pedido, numero: reclamo.pedido_numero } : pedidoInicial;
  /** undefined: todavía no se tocó; si el pedido tiene un solo producto, vale ese. */
  const [detalle, setDetalle] = useState<number | null | undefined>(reclamo ? reclamo.pedido_detalle : undefined);
  const [producto, setProducto] = useState<ProductoElegido | null>(
    reclamo?.producto ? { id: reclamo.producto, nombre: reclamo.producto_nombre ?? "" } : null,
  );
  const [contacto, setContacto] = useState<number | null>(reclamo?.contacto ?? null);
  const [cantidad, setCantidad] = useState(reclamo?.cantidad_afectada ?? "");
  const [unidad, setUnidad] = useState<UnidadReclamo | "">(reclamo?.unidad_afectada ?? "");
  const [prioridad, setPrioridad] = useState<PrioridadReclamo>(reclamo?.prioridad ?? "normal");
  const [archivos, setArchivos] = useState<File[]>([]);
  const [involucrado, setInvolucrado] = useState<number | null>(null);
  const [masDatos, setMasDatos] = useState(Boolean(
    reclamo && (reclamo.contacto || reclamo.cantidad_afectada || reclamo.prioridad !== "normal"),
  ));
  const [errores, setErrores] = useState<ReturnType<typeof erroresDe>>({ general: "", campos: {} });
  const { campos } = errores;

  const { data: clientes = [], isLoading: cargandoClientes } = useCuentasComerciales();
  const { data: ficha } = useCuentaComercial(cliente ?? 0);
  const { data: pedidos, isLoading: cargandoPedidos } = usePedidosDeCliente(cliente);
  const { data: conDetalles, isLoading: cargandoDetalles } = usePedidoConDetalles(pedido ?? 0);
  const { data: abiertos } = useReclamos({ pedido, terminados: "false", page_size: 5 }, pedido !== null);

  const contraPersona = dirigido === "persona";
  const { data: todas = [], isLoading: cargandoCategorias, isError: sinCategorias } = useCategoriasReclamo();
  const categorias = elegibles(todas, dirigido, opcion);
  const categoria = categorias.find((item) => item.id === categoriaTocada)
    ?? categorias.find((item) => categoriaTocada === null && item.opciones.some((una) => una.id === opcion));
  /** Por el pedido entero («Llegó tarde») o contra una persona no se pide producto ni cantidad. */
  const elegida = categoria?.opciones.find((item) => item.id === opcion);
  const sinProducto = contraPersona || elegida?.afecta_producto === false;
  // Si se registra desde un pedido, o ya lo tenía, se conserva aunque el motivo no lo pregunte.
  const pidePedido = (!contraPersona && elegida?.pide_pedido !== false) || pedidoFijado !== undefined;
  // La cantidad es de algo: primero hay que decir de qué pedido o producto.
  const pideCantidad = !sinProducto && (pedido !== null || producto !== null || Boolean(cantidad));
  // Uno anterior a las categorías conserva su motivo mientras no se elija otro.
  const motivoAnterior = reclamo !== undefined && reclamo.opcion === null && dirigido === "" ? reclamo.motivo_label : "";
  const { data: personas = [], isLoading: cargandoPersonas } = usePersonas(!reclamo && contraPersona);
  const bloqueaMotivo = reclamo !== undefined && !reclamo.acciones_permitidas.includes("corregir_motivo");

  const elegido = clientes.find((item) => item.id === cliente);
  const opcionesPedido = pedidos?.results ?? [];
  const detalles = pedido ? conDetalles?.detalles.filter((item) => !item.es_historico || item.id === detalle) ?? [] : [];
  const detalleElegido = detalle === undefined ? (detalles.length === 1 ? detalles[0].id : null) : detalle;
  const repetidos = pedido ? (abiertos?.results ?? []).filter((item) => item.id !== reclamo?.id && item.pedido === pedido) : [];
  const contactos = (ficha?.contactos ?? []).filter((item) => item.activo);

  const cambiarCliente = (id: number | null) => {
    setCliente(id);
    setPedido(null);
    setDetalle(undefined);
    setContacto(null);
  };

  const cambiarDirigido = (nuevo: DirigidoA) => {
    if (nuevo === dirigido) return;
    setDirigido(nuevo);
    setCategoria(null);
    setOpcion(null);
    setInvolucrado(null);
  };

  const guardar = async () => {
    if (!cliente || !canal || (!opcion && !motivoAnterior)) return;
    setErrores({ general: "", campos: {} });
    const datos: DatosReclamo = {
      opcion, descripcion: descripcion.trim(), fecha_reclamo: fecha, canal, pedido: pidePedido ? pedido : null,
      pedido_detalle: pedido && !sinProducto ? detalleElegido : null,
      producto: pedido || sinProducto ? null : producto?.id ?? null,
      contacto, prioridad, cantidad_afectada: pideCantidad ? cantidad.trim() || null : null, unidad_afectada: pideCantidad ? unidad : "",
    };
    try {
      onGuardado(reclamo
        ? await corregir.mutateAsync({ id: reclamo.id, datos })
        : await registrar.mutateAsync({ ...datos, cuenta_comercial: cliente, evidencias: archivos, involucrado }));
    } catch (error) {
      const nuevos = erroresDe(error);
      setErrores(nuevos);
      if (["contacto", "cantidad_afectada", "unidad_afectada", "prioridad"].some((campo) => nuevos.campos[campo])) setMasDatos(true);
    }
  };

  // En lo que investiga Ventas, quien atiende al cliente ya cuenta como persona involucrada.
  const seEntiende = categoria?.investiga === "ventas" ? elegido?.ejecutivo_nombre : null;

  return (
    <VentanaActividad
      titulo={reclamo ? `Corregir ${reclamo.numero}` : "Registrar reclamo"}
      descripcion={reclamo ? `${reclamo.cliente_nombre}. El cambio queda en el historial.` : undefined}
      guardar={reclamo ? "Guardar cambios" : "Registrar reclamo"}
      guardando={guardando}
      bloqueado={!cliente || (!opcion && !motivoAnterior) || !canal || !fecha || !descripcion.trim() || (pedido !== null && cargandoDetalles)}
      error={errores.general}
      onClose={onClose}
      onSubmit={() => void guardar()}
    >
      {!reclamo && (
        <Campo id="reclamo-cliente" etiqueta="Cliente" error={campos.cuenta_comercial}>
          <BuscadorCliente id="reclamo-cliente" clientes={clientes} valor={cliente} onCambio={cambiarCliente} cargando={cargandoClientes} disabled={guardando} />
          {elegido && <p className="mt-1 text-xs text-muted-foreground">
            {elegido.ejecutivo_asignado ? <>Queda a cargo de <strong className="font-semibold text-foreground">{elegido.ejecutivo_nombre}</strong>.</> : "No tiene ejecutiva asignada: podrá atenderlo cualquier ejecutiva comercial."}
          </p>}
        </Campo>
      )}
      <fieldset disabled={guardando || bloqueaMotivo}>
        <legend className={ETIQUETA}>¿Contra qué reclama?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(DIRIGIDOS) as DirigidoA[]).map((valor) => (
            <label key={valor} className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 has-disabled:cursor-not-allowed has-disabled:opacity-70 ${dirigido === valor ? "border-primary bg-primary/10" : "border-border hover:bg-secondary"}`}>
              <input type="radio" name="reclamo-dirigido" aria-label={DIRIGIDOS[valor].nombre} checked={dirigido === valor} onChange={() => cambiarDirigido(valor)} className="mt-0.5 accent-primary" />
              <span className="text-sm"><span className="font-semibold text-foreground">{DIRIGIDOS[valor].nombre}</span><span className="block text-xs text-muted-foreground">{DIRIGIDOS[valor].ayuda}</span></span>
            </label>
          ))}
        </div>
        {bloqueaMotivo && <p className="mt-1 text-xs text-muted-foreground">Figuras como persona involucrada: el motivo solo lo cambia Gerencia.</p>}
        {motivoAnterior && <p className="mt-1 text-xs text-muted-foreground">Se registró como «{motivoAnterior}». Elige una opción si quieres detallarlo.</p>}
        {sinCategorias && <p role="alert" className="mt-1 text-xs font-medium text-destructive">No se pudieron cargar los motivos. Cierra la ventana e inténtalo de nuevo.</p>}
      </fieldset>
      {dirigido && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="reclamo-categoria" etiqueta="Categoría">
            <select
              id="reclamo-categoria" value={categoria?.id ?? ""} disabled={guardando || bloqueaMotivo || cargandoCategorias} className={CONTROL}
              onChange={(event) => { setCategoria(Number(event.target.value) || null); setOpcion(null); }}
            >
              <option value="">{cargandoCategorias ? "Cargando…" : "Elige la categoría"}</option>
              {categorias.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
            </select>
          </Campo>
          <Campo id="reclamo-motivo" etiqueta="Motivo" error={campos.opcion ?? campos.motivo}>
            <select id="reclamo-motivo" value={opcion ?? ""} disabled={guardando || bloqueaMotivo || !categoria} className={CONTROL} onChange={(event) => setOpcion(Number(event.target.value) || null)}>
              <option value="">{categoria ? "Elige el motivo" : "Primero elige la categoría"}</option>
              {categoria?.opciones.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
            </select>
          </Campo>
        </div>
      )}
      {contraPersona && !reclamo && (
        <Campo id="reclamo-involucrado" etiqueta="¿Contra quién?" error={campos.involucrado}>
          <SelectorPersona id="reclamo-involucrado" personas={personas} valor={involucrado} onCambio={setInvolucrado} vacia="No se sabe quién" cargando={cargandoPersonas} disabled={guardando} />
          <p className="mt-1 text-xs text-muted-foreground">
            {seEntiende && involucrado === null ? `Si no eliges a nadie, se entiende que es ${seEntiende}, que atiende a este cliente.` : "Esa persona no podrá investigar el reclamo."}
          </p>
        </Campo>
      )}
      <Campo id="reclamo-descripcion" etiqueta="¿Qué pasó?" error={campos.descripcion}>
        <textarea id="reclamo-descripcion" rows={3} value={descripcion} onChange={(event) => setDescripcion(event.target.value)} placeholder={contraPersona ? "Ej. Escribió tres veces y no le contestaron" : "Ej. El sello de las bolsas se abre al llenarlas"} disabled={guardando} className={AREA} />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="reclamo-fecha" etiqueta="¿Cuándo reclamó?" error={campos.fecha_reclamo}>
          <input id="reclamo-fecha" type="date" max={hoy()} value={fecha} onChange={(event) => setFecha(event.target.value)} disabled={guardando} className={CONTROL} />
        </Campo>
        <Campo id="reclamo-canal" etiqueta="¿Por dónde se comunicó?" error={campos.canal}>
          <Lista id="reclamo-canal" opciones={CANALES} valor={canal} onCambio={setCanal} vacia="Elige el medio" disabled={guardando} />
        </Campo>
      </div>

      {pidePedido && (<Campo id="reclamo-pedido" etiqueta="Pedido (opcional)" error={campos.pedido}>
        <select
          id="reclamo-pedido" value={pedido ?? ""} disabled={guardando || !cliente || cargandoPedidos} className={CONTROL}
          onChange={(event) => { setPedido(event.target.value ? Number(event.target.value) : null); setDetalle(undefined); }}
        >
          <option value="">{!cliente ? "Primero elige el cliente" : cargandoPedidos ? "Cargando pedidos…" : opcionesPedido.length || pedido ? "No corresponde a un pedido o no se sabe" : "Este cliente no tiene pedidos"}</option>
          {pedido !== null && pedido === pedidoFijado?.id && !opcionesPedido.some((item) => item.id === pedido) && <option value={pedido}>{pedidoFijado.numero}</option>}
          {opcionesPedido.map((item) => <option key={item.id} value={item.id}>{item.numero} · {formatDate(item.fecha_pedido)}</option>)}
        </select>
        {repetidos.length > 0 && (
          <p role="status" className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-foreground">
            Este pedido ya tiene un reclamo abierto:{" "}
            {repetidos.map((item, indice) => <span key={item.id}>{indice > 0 && ", "}<Link to={`/reclamos/${item.id}`} target="_blank" className="font-semibold underline underline-offset-2">{item.numero}</Link></span>)}. Revisa que no sea el mismo.
          </p>
        )}
      </Campo>)}
      {!sinProducto && pedido !== null && detalles.length > 0 && (
        <Campo id="reclamo-detalle" etiqueta="Producto del pedido (opcional)" error={campos.pedido_detalle}>
          <select id="reclamo-detalle" value={detalleElegido ?? ""} onChange={(event) => setDetalle(event.target.value ? Number(event.target.value) : null)} disabled={guardando} className={CONTROL}>
            <option value="">Todo el pedido o no se sabe</option>
            {detalles.map((item) => <option key={item.id} value={item.id}>{nombreDe(item)}</option>)}
          </select>
        </Campo>
      )}
      {dirigido === "producto" && !sinProducto && pedido === null && (
        <Campo id="reclamo-producto" etiqueta="Producto del catálogo (opcional)" error={campos.producto}>
          <BuscadorProducto id="reclamo-producto" valor={producto} onCambio={setProducto} disabled={guardando} />
        </Campo>
      )}
      {!reclamo && <SelectorArchivos etiqueta="Fotos o PDF (opcional)" archivos={archivos} maximo={MAX_ARCHIVOS} onCambio={setArchivos} error={campos.evidencias} disabled={guardando} />}

      {masDatos ? (
        <div className="space-y-4 border-t border-border pt-4">
          <Campo id="reclamo-contacto" etiqueta="Persona que reclamó" error={campos.contacto}>
            <select id="reclamo-contacto" value={contacto ?? ""} onChange={(event) => setContacto(event.target.value ? Number(event.target.value) : null)} disabled={guardando || !cliente} className={CONTROL}>
              <option value="">{!cliente ? "Primero elige el cliente" : contactos.length ? "Sin indicar" : "Este cliente no tiene contactos"}</option>
              {contacto !== null && contacto === reclamo?.contacto && !contactos.some((item) => item.id === contacto) && <option value={contacto}>{reclamo.contacto_nombre}</option>}
              {contactos.map((item) => <option key={item.id} value={item.id}>{[item.nombres, item.apellido_paterno].filter(Boolean).join(" ")}</option>)}
            </select>
          </Campo>
          <div className="grid gap-4 sm:grid-cols-3">
            {pideCantidad && <><Campo id="reclamo-cantidad" etiqueta="Cantidad afectada" error={campos.cantidad_afectada}>
              <input id="reclamo-cantidad" type="number" min="0.01" step="0.01" inputMode="decimal" value={cantidad} onChange={(event) => setCantidad(event.target.value)} disabled={guardando} className={CONTROL} />
            </Campo>
            <Campo id="reclamo-unidad" etiqueta="Unidad" error={campos.unidad_afectada}>
              <Lista id="reclamo-unidad" opciones={UNIDADES} valor={unidad} onCambio={setUnidad} vacia="Sin indicar" disabled={guardando} />
            </Campo></>}
            <Campo id="reclamo-prioridad" etiqueta="Prioridad" error={campos.prioridad}>
              <Lista id="reclamo-prioridad" opciones={PRIORIDADES} valor={prioridad} onCambio={(valor) => valor && setPrioridad(valor)} disabled={guardando} />
            </Campo>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setMasDatos(true)} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"><Plus className="h-3.5 w-3.5" />{pideCantidad ? "Agregar contacto, cantidad o prioridad" : "Agregar contacto o prioridad"}</button>
      )}
    </VentanaActividad>
  );
}
