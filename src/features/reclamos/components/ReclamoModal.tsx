import { useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";

import { useCuentaComercial, useCuentasComerciales, usePedidoConDetalles } from "@/features/comercial/comercial.hooks";
import type { PedidoDetalleVista } from "@/features/comercial/comercial.types";
import VentanaActividad from "@/features/comercial/components/actividades/VentanaActividad";
import BuscadorCliente from "@/features/comercial/components/BuscadorCliente";
import { formatDate } from "@/features/comercial/utils/comercial.formatters";

import { useCorregirReclamo, usePedidosDeCliente, usePersonas, useReclamos, useRegistrarReclamo } from "../reclamos.hooks";
import { CANALES, erroresDe, esDeVentas, hoy, MAX_ARCHIVOS, MOTIVOS, PRIORIDADES, UNIDADES } from "../reclamos.model";
import type { CanalReclamo, DatosReclamo, MotivoReclamo, PrioridadReclamo, Reclamo, UnidadReclamo } from "../reclamos.types";
import BuscadorProducto, { type ProductoElegido } from "./BuscadorProducto";
import { Campo, Lista } from "./controles";
import { AREA, CONTROL } from "./estilos";
import SelectorPersona from "./SelectorPersona";
import SelectorArchivos from "./SelectorArchivos";

const nombreDe = (detalle: PedidoDetalleVista) =>
  detalle.producto_version?.nombre || detalle.especificacion_snapshot?.nombre || detalle.especificacion_producto_solicitado_version?.categoria || "Producto";

/**
 * Registra un reclamo o corrige sus datos. Solo se piden cinco; lo demás es opcional.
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
  const [motivo, setMotivo] = useState<MotivoReclamo | "">(reclamo?.motivo ?? "");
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
    reclamo && (reclamo.producto || reclamo.contacto || reclamo.cantidad_afectada || reclamo.prioridad !== "normal"),
  ));
  const [errores, setErrores] = useState<ReturnType<typeof erroresDe>>({ general: "", campos: {} });
  const { campos } = errores;

  const { data: clientes = [], isLoading: cargandoClientes } = useCuentasComerciales();
  const { data: ficha } = useCuentaComercial(cliente ?? 0);
  const { data: pedidos, isLoading: cargandoPedidos } = usePedidosDeCliente(cliente);
  const { data: conDetalles, isLoading: cargandoDetalles } = usePedidoConDetalles(pedido ?? 0);
  const { data: abiertos } = useReclamos({ pedido, terminados: "false", page_size: 5 }, pedido !== null);

  const deVentas = esDeVentas(motivo);
  const { data: personas = [], isLoading: cargandoPersonas } = usePersonas(!reclamo && (deVentas || masDatos));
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

  const guardar = async () => {
    if (!cliente || !motivo || !canal) return;
    setErrores({ general: "", campos: {} });
    const datos: DatosReclamo = {
      motivo, descripcion: descripcion.trim(), fecha_reclamo: fecha, canal, pedido,
      pedido_detalle: pedido ? detalleElegido : null,
      producto: pedido ? null : producto?.id ?? null,
      contacto, prioridad, cantidad_afectada: cantidad.trim() || null, unidad_afectada: unidad,
    };
    try {
      onGuardado(reclamo
        ? await corregir.mutateAsync({ id: reclamo.id, datos })
        : await registrar.mutateAsync({ ...datos, cuenta_comercial: cliente, evidencias: archivos, involucrado }));
    } catch (error) {
      const nuevos = erroresDe(error);
      setErrores(nuevos);
      if (["producto", "contacto", "cantidad_afectada", "unidad_afectada", "prioridad", "involucrado"].some((campo) => nuevos.campos[campo])) setMasDatos(true);
    }
  };

  const campoInvolucrado = !reclamo && (
    <Campo id="reclamo-involucrado" etiqueta="¿Reclama por alguien de la empresa? (opcional)" error={campos.involucrado}>
      <SelectorPersona id="reclamo-involucrado" personas={personas} valor={involucrado} onCambio={setInvolucrado} vacia="No, o no se sabe" cargando={cargandoPersonas} disabled={guardando} />
      <p className="mt-1 text-xs text-muted-foreground">Esa persona no podrá investigar el reclamo.</p>
    </Campo>
  );

  return (
    <VentanaActividad
      titulo={reclamo ? `Corregir ${reclamo.numero}` : "Registrar reclamo"}
      descripcion={reclamo ? `${reclamo.cliente_nombre}. El cambio queda en el historial.` : undefined}
      guardar={reclamo ? "Guardar cambios" : "Registrar reclamo"}
      guardando={guardando}
      bloqueado={!cliente || !motivo || !canal || !fecha || !descripcion.trim() || (pedido !== null && cargandoDetalles)}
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
      <Campo id="reclamo-motivo" etiqueta="¿Por qué reclama?" error={campos.motivo}>
        <Lista id="reclamo-motivo" opciones={MOTIVOS} valor={motivo} onCambio={setMotivo} vacia="Elige el motivo" disabled={guardando || bloqueaMotivo} />
        {bloqueaMotivo && <p className="mt-1 text-xs text-muted-foreground">Figuras como persona involucrada: el motivo solo lo cambia Gerencia.</p>}
      </Campo>
      {deVentas && campoInvolucrado}
      <Campo id="reclamo-descripcion" etiqueta="¿Qué pasó?" error={campos.descripcion}>
        <textarea id="reclamo-descripcion" rows={3} value={descripcion} onChange={(event) => setDescripcion(event.target.value)} placeholder="Ej. El sello de las bolsas se abre al llenarlas" disabled={guardando} className={AREA} />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="reclamo-fecha" etiqueta="¿Cuándo reclamó?" error={campos.fecha_reclamo}>
          <input id="reclamo-fecha" type="date" max={hoy()} value={fecha} onChange={(event) => setFecha(event.target.value)} disabled={guardando} className={CONTROL} />
        </Campo>
        <Campo id="reclamo-canal" etiqueta="¿Por dónde se comunicó?" error={campos.canal}>
          <Lista id="reclamo-canal" opciones={CANALES} valor={canal} onCambio={setCanal} vacia="Elige el medio" disabled={guardando} />
        </Campo>
      </div>

      <Campo id="reclamo-pedido" etiqueta="Pedido (opcional)" error={campos.pedido}>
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
      </Campo>
      {pedido !== null && detalles.length > 0 && (
        <Campo id="reclamo-detalle" etiqueta="Producto del pedido (opcional)" error={campos.pedido_detalle}>
          <select id="reclamo-detalle" value={detalleElegido ?? ""} onChange={(event) => setDetalle(event.target.value ? Number(event.target.value) : null)} disabled={guardando} className={CONTROL}>
            <option value="">Todo el pedido o no se sabe</option>
            {detalles.map((item) => <option key={item.id} value={item.id}>{nombreDe(item)}</option>)}
          </select>
        </Campo>
      )}
      {!reclamo && <SelectorArchivos etiqueta="Fotos o PDF (opcional)" archivos={archivos} maximo={MAX_ARCHIVOS} onCambio={setArchivos} error={campos.evidencias} disabled={guardando} />}

      {masDatos ? (
        <div className="space-y-4 border-t border-border pt-4">
          {pedido === null && (
            <Campo id="reclamo-producto" etiqueta="Producto del catálogo" error={campos.producto}>
              <BuscadorProducto id="reclamo-producto" valor={producto} onCambio={setProducto} disabled={guardando} />
            </Campo>
          )}
          <Campo id="reclamo-contacto" etiqueta="Persona que reclamó" error={campos.contacto}>
            <select id="reclamo-contacto" value={contacto ?? ""} onChange={(event) => setContacto(event.target.value ? Number(event.target.value) : null)} disabled={guardando || !cliente} className={CONTROL}>
              <option value="">{!cliente ? "Primero elige el cliente" : contactos.length ? "Sin indicar" : "Este cliente no tiene contactos"}</option>
              {contacto !== null && contacto === reclamo?.contacto && !contactos.some((item) => item.id === contacto) && <option value={contacto}>{reclamo.contacto_nombre}</option>}
              {contactos.map((item) => <option key={item.id} value={item.id}>{[item.nombres, item.apellido_paterno].filter(Boolean).join(" ")}</option>)}
            </select>
          </Campo>
          <div className="grid gap-4 sm:grid-cols-3">
            <Campo id="reclamo-cantidad" etiqueta="Cantidad afectada" error={campos.cantidad_afectada}>
              <input id="reclamo-cantidad" type="number" min="0.01" step="0.01" inputMode="decimal" value={cantidad} onChange={(event) => setCantidad(event.target.value)} disabled={guardando} className={CONTROL} />
            </Campo>
            <Campo id="reclamo-unidad" etiqueta="Unidad" error={campos.unidad_afectada}>
              <Lista id="reclamo-unidad" opciones={UNIDADES} valor={unidad} onCambio={setUnidad} vacia="Sin indicar" disabled={guardando} />
            </Campo>
            <Campo id="reclamo-prioridad" etiqueta="Prioridad" error={campos.prioridad}>
              <Lista id="reclamo-prioridad" opciones={PRIORIDADES} valor={prioridad} onCambio={(valor) => valor && setPrioridad(valor)} disabled={guardando} />
            </Campo>
          </div>
          {!deVentas && campoInvolucrado}
        </div>
      ) : (
        <button type="button" onClick={() => setMasDatos(true)} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"><Plus className="h-3.5 w-3.5" />Agregar contacto, producto, cantidad o prioridad</button>
      )}
    </VentanaActividad>
  );
}
