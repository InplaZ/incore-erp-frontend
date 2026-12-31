import { useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import Toast from "@/components/ui/Toast";
import type { EventoLineaTiempo } from "@/features/comercial/comercial.types";
import LineaTiempo from "@/features/comercial/components/LineaTiempo";
import { formatDate, formatDateTime, formatNumber } from "@/features/comercial/utils/comercial.formatters";

import AccionInvestigacionModal from "../components/AccionInvestigacionModal";
import AgendaReclamo from "../components/AgendaReclamo";
import AnularReclamoModal from "../components/AnularReclamoModal";
import CiclosAnteriores from "../components/CiclosAnteriores";
import { SECUNDARIO } from "../components/estilos";
import EtapasReclamo from "../components/EtapasReclamo";
import { EtiquetaPrioridad } from "../components/Etiquetas";
import EvidenciasReclamo from "../components/EvidenciasReclamo";
import InvestigacionReclamo from "../components/InvestigacionReclamo";
import MasOpciones from "../components/MasOpciones";
import ReclamoModal from "../components/ReclamoModal";
import SolucionReclamo from "../components/SolucionReclamo";
import VerificacionReclamo from "../components/VerificacionReclamo";
import { useAccionReclamo, useHistorialReclamo, useReclamo } from "../reclamos.hooks";
import { CANALES, DIRIGIDOS, erroresDe, PASOS, UNIDADES } from "../reclamos.model";
import type { AccionReclamo } from "../reclamos.types";

type Ventana = "corregir" | "esperar" | "anular";
/** Sobre todo el reclamo, sin importar la etapa. */
const OPCIONES: { accion: AccionReclamo; ventana: Ventana; texto: string }[] = [
  { accion: "corregir", ventana: "corregir", texto: "Corregir datos" },
  { accion: "poner_en_espera", ventana: "esperar", texto: "Poner en espera" },
  { accion: "anular", ventana: "anular", texto: "Anular reclamo" },
];

export default function ReclamoDetallePage() {
  const id = Number(useParams().id) || 0;
  const { data: reclamo, isLoading, isError, error, refetch } = useReclamo(id);
  const historial = useHistorialReclamo(id);
  const [ventana, setVentana] = useState<Ventana | null>(null);
  const [aviso, setAviso] = useState("");
  const reanudar = useAccionReclamo();
  const [errorReanudar, setErrorReanudar] = useState("");

  const eventos = useMemo(() => (historial.data ?? []).map((evento): EventoLineaTiempo => ({
    id: String(evento.id), categoria: "actividad", titulo: evento.accion, detalle: evento.detalle,
    fecha: evento.fecha, usuario: evento.usuario_nombre, actividad: null, solicitud: null, pedido: null,
  })), [historial.data]);

  if (isLoading) return <p className="py-16 text-center text-sm text-muted-foreground">Cargando reclamo…</p>;
  if (!reclamo) {
    const noExiste = !id || (isError && (error as { code?: string }).code === "NOT_FOUND");
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center text-sm">
        <p role="alert" className="text-foreground">{noExiste ? "Este reclamo no existe." : "No se pudo cargar el reclamo."}</p>
        {noExiste ? <Link to="/reclamos" className={SECUNDARIO}>Ver reclamos</Link> : <button type="button" onClick={() => void refetch()} className={SECUNDARIO}>Reintentar</button>}
      </div>
    );
  }

  const puede = reclamo.acciones_permitidas;
  const terminar = (texto: string) => { setVentana(null); setAviso(texto); };
  const continuar = async () => {
    setErrorReanudar("");
    try {
      await reanudar.mutateAsync({ id: reclamo.id, ruta: "reanudar", datos: {} });
      setAviso("Reclamo reanudado");
    } catch (fallo) {
      setErrorReanudar(erroresDe(fallo).general);
    }
  };

  // Lo que sigue va primero; lo demás conserva el orden en que ocurrió.
  const sigue = reclamo.turno && PASOS[reclamo.turno.paso].etapa;
  const etapas = [
    { etapa: "investigacion", contenido: <InvestigacionReclamo key="investigacion" reclamo={reclamo} onListo={setAviso} /> },
    { etapa: "solucion", contenido: <SolucionReclamo key="solucion" reclamo={reclamo} onListo={setAviso} /> },
    { etapa: "verificacion", contenido: <VerificacionReclamo key="verificacion" reclamo={reclamo} onListo={setAviso} /> },
  ];
  const otros = [
    ["Producto", reclamo.producto_nombre],
    ["Pedido", reclamo.pedido && <Link to={`/pedido?pedido=${reclamo.pedido}`} className="font-medium text-primary hover:underline">{reclamo.pedido_numero}</Link>],
    ["Cantidad afectada", reclamo.cantidad_afectada && reclamo.unidad_afectada && `${formatNumber(reclamo.cantidad_afectada)} ${UNIDADES[reclamo.unidad_afectada].toLowerCase()}`],
    ["Persona que reclamó", reclamo.contacto_nombre],
    ["Oferta", reclamo.solicitud_comercial && <Link to={`/requerimientos/${reclamo.solicitud_comercial}`} className="font-medium text-primary hover:underline">Oferta #{reclamo.solicitud_comercial}</Link>],
  ] as [string, ReactNode][];
  // No se avisa que falta lo que con ese motivo no se pide.
  const noSePiden = ["Oferta", ...(reclamo.afecta_producto ? [] : ["Producto", "Cantidad afectada"]), ...(reclamo.dirigido_a === "persona" ? ["Pedido"] : [])];
  const faltan = otros.filter(([nombre, valor]) => !valor && !noSePiden.includes(nombre)).map(([nombre]) => nombre.toLowerCase());
  const bloques = [
    ...etapas.filter((item) => item.etapa === sigue).map((item) => item.contenido),
    <section key="reclamo" className="rounded-xl border border-border bg-card">
      <h2 className="border-b border-border px-5 py-4 text-base font-semibold text-foreground">Qué reclamó</h2>
      <div className="space-y-4 p-5">
        <p className="whitespace-pre-line break-words text-sm text-foreground">{reclamo.descripcion}</p>
        <dl className="grid gap-4 border-t border-border pt-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {reclamo.dirigido_a && <Dato nombre="Reclama contra">{DIRIGIDOS[reclamo.dirigido_a].nombre}</Dato>}
          {otros.filter(([, valor]) => valor).map(([nombre, valor]) => <Dato key={nombre} nombre={nombre}>{valor}</Dato>)}
          <Dato nombre="Fecha del reclamo">{formatDate(reclamo.fecha_reclamo)} · {CANALES[reclamo.canal]}</Dato>
          <Dato nombre="Registrado por">{reclamo.registrado_por_nombre} · {formatDateTime(reclamo.created_at)}</Dato>
        </dl>
        {faltan.length > 0 && <p className="text-xs text-muted-foreground">Sin indicar: {faltan.join(", ")}.</p>}
      </div>
    </section>,
    ...etapas.filter((item) => item.etapa !== sigue).map((item) => item.contenido),
  ];

  return (
    <div className="space-y-4">
      <Volver />
      <header className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5 lg:flex-row lg:items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-foreground">{reclamo.numero}</h1>
            <EtiquetaPrioridad reclamo={reclamo} />
          </div>
          <p className="mt-1 text-sm text-foreground"><Link to={`/clientes/${reclamo.cuenta_comercial}`} className="font-medium text-primary hover:underline">{reclamo.cliente_nombre}</Link> · {reclamo.motivo_label}{reclamo.ciclo > 1 && ` · Reabierto, ciclo ${reclamo.ciclo}`}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {reclamo.ejecutiva_a_cargo ? <>A cargo de <strong className="font-semibold text-foreground">{reclamo.ejecutiva_a_cargo.nombre}</strong></> : "El cliente no tiene ejecutiva asignada: puede atenderlo cualquier ejecutiva comercial"}
            {puede.length === 0 && reclamo.fecha_cierre === null && " · Solo consulta"}
          </p>
        </div>
        <MasOpciones derecha opciones={OPCIONES.filter((opcion) => puede.includes(opcion.accion)).map((opcion) => ({ texto: opcion.texto, onClick: () => setVentana(opcion.ventana) }))} />
      </header>

      <EtapasReclamo reclamo={reclamo} />
      {reclamo.en_espera && reclamo.espera_desde && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-5 py-3 text-sm text-foreground">
          <p className="min-w-0 break-words"><strong>En espera desde el {formatDate(reclamo.espera_desde)}:</strong> {reclamo.espera_motivo}</p>
          {puede.includes("reanudar") && <button type="button" onClick={() => void continuar()} disabled={reanudar.isPending} className={SECUNDARIO}>Reanudar</button>}
          {errorReanudar && <p role="alert" className="w-full font-medium text-destructive">{errorReanudar}</p>}
        </div>
      )}
      {reclamo.fecha_cierre && (
        <div role="status" className="rounded-xl border border-border bg-secondary/60 px-5 py-3 text-sm text-foreground">
          <p><strong>{reclamo.estado_label}{reclamo.motivo_cierre && ":"}</strong> <span className="whitespace-pre-line break-words">{reclamo.motivo_cierre}</span></p>
          <p className="mt-0.5 text-xs text-muted-foreground">{reclamo.cerrado_por_nombre} · {formatDateTime(reclamo.fecha_cierre)}{reclamo.cliente_informado_en && reclamo.cliente_informado_medio && ` · Cliente informado el ${formatDate(reclamo.cliente_informado_en)} (${CANALES[reclamo.cliente_informado_medio]})`}</p>
        </div>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          {bloques}
          <CiclosAnteriores reclamo={reclamo} />
          <EvidenciasReclamo reclamo={reclamo} />
        </div>
        <div className="min-w-0 space-y-4">
          <AgendaReclamo reclamo={reclamo} onListo={setAviso} />
          <section className="rounded-xl border border-border bg-card">
            <h2 className="border-b border-border px-5 py-4 text-base font-semibold text-foreground">Historial</h2>
            <LineaTiempo eventos={eventos} cargando={historial.isLoading} error={historial.isError} />
          </section>
        </div>
      </div>

      {ventana === "corregir" && <ReclamoModal reclamo={reclamo} onClose={() => setVentana(null)} onGuardado={() => terminar("Cambios guardados")} />}
      {ventana === "anular" && <AnularReclamoModal reclamo={reclamo} onClose={() => setVentana(null)} onAnulado={() => terminar("Reclamo anulado")} />}
      {ventana === "esperar" && <AccionInvestigacionModal tipo="esperar" reclamo={reclamo} usuario={null} onClose={() => setVentana(null)} onListo={terminar} />}
      {aviso && <Toast open title={aviso} onClose={() => setAviso("")} />}
    </div>
  );
}

/** Vuelve a la lista con los filtros que tenía; si se entró directo, a la lista completa. */
function Volver() {
  const navigate = useNavigate();
  const volver = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate("/reclamos"));
  return <button type="button" onClick={volver} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />Volver</button>;
}

function Dato({ nombre, children }: { nombre: string; children: ReactNode }) {
  return <div className="min-w-0"><dt className="text-xs text-muted-foreground">{nombre}</dt><dd className="mt-0.5 break-words font-medium text-foreground">{children}</dd></div>;
}
