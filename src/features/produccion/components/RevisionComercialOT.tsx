import { useState } from "react";
import Button from "@/components/ui/Button";
import type {
  OrdenRevisionComercial,
  PedidoDetalleVista,
} from "@/features/comercial/comercial.types";
import { numero } from "@/features/comercial/utils/peso";
import CambiosProduccion from "./CambiosProduccion";
import DisenoCliente from "./DisenoCliente";
import PdfPreviewModal from "@/features/productos/PDFPreViewModal";
import { ordenesTrabajoApi } from "../ordenes-trabajo-api";
import { useParametrosOT, useReenviarOT, useRevisarOTComercialmente } from "../ordenes-trabajo.hooks";

const TIPOS = {
  homologado: "Producto homologado: solo requiere la aprobación de la ejecutiva",
  viable: "Producto viable: puede aprobarlo la ejecutiva",
  no_viable: "Producto no viable: autorizado antes por el Jefe de Producción",
};

const ESTADOS = {
  pendiente: { label: "Por aprobar", className: "bg-amber-100 text-amber-800" },
  aceptada: { label: "Aprobada por la ejecutiva", className: "bg-emerald-100 text-emerald-800" },
  rechazada: { label: "Rechazada por la ejecutiva", className: "bg-red-100 text-red-800" },
};

const OCULTOS = new Set(["id", "orden_produccion", "created_at", "updated_at"]);

const ETIQUETAS: Record<string, string> = { nombre_diseno_a: "Nombre del diseño cara A", nombre_diseno_b: "Nombre del diseño cara B", refilado_despues_de: "Refilado después de", rebobinado_despues_de: "Rebobinado después de" };
const VALORES: Record<string, string> = { extrusion: "Extrusión", flexografia: "Flexografía", flexografia_cara_1: "Flexografía, cara 1" };

function etiqueta(campo: string) {
  if (ETIQUETAS[campo]) return ETIQUETAS[campo];
  const nombre = campo.replaceAll("_", " ");
  return nombre.charAt(0).toUpperCase() + nombre.slice(1);
}

function texto(valor: unknown): string {
  if (valor === null || valor === undefined || valor === "") return "—";
  if (typeof valor === "boolean") return valor ? "Sí" : "No";
  if (Array.isArray(valor)) return valor.map(texto).join("; ") || "—";
  if (typeof valor === "object") {
    return Object.entries(valor)
      .filter(([campo, item]) => !OCULTOS.has(campo) && texto(item) !== "—")
      .map(([campo, item]) => `${etiqueta(campo)}: ${texto(item)}`)
      .join(", ");
  }
  return VALORES[String(valor)] ?? String(valor);
}

/** Datos de fabricación que la ejecutiva revisa antes de decidir. */
function DatosOrden({ ordenId }: { ordenId: number }) {
  const { data, isLoading, isError } = useParametrosOT(ordenId);

  if (isLoading) return <p className="mt-2 text-xs text-muted-foreground">Cargando datos…</p>;
  if (isError || !data) {
    return (
      <p role="alert" className="mt-2 text-xs text-destructive">
        No se pudieron cargar los datos de la orden.
      </p>
    );
  }

  const areas = [
    ["Extrusión", data.extrusion],
    ["Flexografía", data.flexografia],
    ["Confección", data.confeccion],
  ] as const;

  return (
    <div className="mt-3 space-y-3">
      {areas.map(([area, parametros]) => {
        const campos = Object.entries(parametros ?? {}).filter(
          ([campo, valor]) => !OCULTOS.has(campo) && texto(valor) !== "—",
        );
        if (campos.length === 0) return null;
        return (
          <section key={area}>
            <h4 className="text-xs font-semibold">{area}</h4>
            <dl className="mt-1 grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2 lg:grid-cols-3">
              {campos.map(([campo, valor]) => (
                <div key={campo}>
                  <dt className="inline text-muted-foreground">{etiqueta(campo)}: </dt>
                  <dd className="inline font-medium">{texto(valor)}</dd>
                </div>
              ))}
            </dl>
          </section>
        );
      })}
    </div>
  );
}

export default function RevisionComercialOT({
  line,
  canReview,
  ordenDestacada,
  onEditar,
  enTabla,
}: {
  line: PedidoDetalleVista;
  canReview: boolean;
  ordenDestacada: number | null;
  onEditar?: (ordenId: number) => void;
  /** Dentro de una tabla: el número, el estado, el PDF y la edición ya están en la fila. */
  enTabla?: { reenviando: boolean };
}) {
  const revisiones = line.ordenes_revision ?? [];

  if (revisiones.length === 0) return null;
  return (
    <div className="w-full space-y-2">
      {line.tipo_aprobacion && (
        <p className="text-xs text-muted-foreground">{TIPOS[line.tipo_aprobacion]}</p>
      )}
      <DisenoCliente diseno={line.diseno} />
      {revisiones.map((orden) => (
        <OrdenRevision
          key={orden.id}
          orden={orden}
          canReview={canReview}
          destacada={orden.id === ordenDestacada}
          onEditar={onEditar}
          enTabla={enTabla}
        />
      ))}
    </div>
  );
}

function OrdenRevision({
  orden,
  canReview,
  destacada,
  onEditar,
  enTabla,
}: {
  orden: OrdenRevisionComercial;
  canReview: boolean;
  destacada: boolean;
  onEditar?: (ordenId: number) => void;
  enTabla?: { reenviando: boolean };
}) {
  const revisar = useRevisarOTComercialmente();
  const reenviar = useReenviarOT();
  const [accion, setAccion] = useState<"aceptar" | "rechazar" | "reenviar" | null>(enTabla?.reenviando ? "reenviar" : null);
  const [motivo, setMotivo] = useState("");
  const [verDatos, setVerDatos] = useState(destacada || Boolean(enTabla));
  const [hoja, setHoja] = useState<{ pdf: Blob; aprobada: boolean } | null>(null);
  const [cargandoHoja, setCargandoHoja] = useState(false);
  const [errorHoja, setErrorHoja] = useState("");
  const estado = ESTADOS[orden.estado];

  const abrirHoja = async (aprobada: boolean) => {
    setErrorHoja("");
    setCargandoHoja(true);
    try {
      setHoja({ pdf: await ordenesTrabajoApi.obtenerHoja(orden.id, aprobada), aprobada });
    } catch {
      setErrorHoja("No se pudo abrir el PDF de la orden.");
    } finally {
      setCargandoHoja(false);
    }
  };

  const confirmar = () => {
    if (!accion) return;
    const opciones = {
      onSuccess: () => {
        setAccion(null);
        setMotivo("");
      },
    };
    if (accion === "reenviar") reenviar.mutate({ ordenId: orden.id, motivo: motivo.trim() }, opciones);
    else revisar.mutate({ ordenId: orden.id, decision: accion, observaciones: motivo.trim() }, opciones);
  };
  const envio = accion === "reenviar" ? reenviar : revisar;

  return (
    <div
      ref={(node) => {
        // Al llegar desde una notificación, muestra la orden indicada.
        if (destacada && node && !node.dataset.visto) {
          node.dataset.visto = "1";
          node.scrollIntoView?.({ block: "center" });
        }
      }}
      className={enTabla ? "" : `rounded-md border p-3 ${destacada ? "border-primary bg-primary/5" : "border-border"}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!enTabla && <div className="flex flex-wrap items-center gap-2 text-sm">
          <strong>{orden.numero}</strong>
          <span className="text-xs text-muted-foreground">Cantidad: {orden.cantidad}</span>
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${estado.className}`}>
            {estado.label}
          </span>
        </div>}
        <div className="flex flex-wrap gap-2">
          {!enTabla && <>
            <Button size="sm" variant="ghost" onClick={() => setVerDatos((ver) => !ver)}>
              {verDatos ? "Ocultar datos" : "Ver datos"}
            </Button>
            <Button size="sm" variant="outline" disabled={cargandoHoja} onClick={() => void abrirHoja(false)}>
              Ver PDF
            </Button>
          </>}
          {orden.pdf_aprobado && (
            <Button size="sm" variant={enTabla ? "outline" : "ghost"} disabled={cargandoHoja} onClick={() => void abrirHoja(true)}
              title={`Copia tal como se aprobó el ${new Date(orden.pdf_aprobado).toLocaleString("es-BO")}`}>
              PDF aprobado
            </Button>
          )}
          {!enTabla && onEditar && orden.editable && (
            <Button size="sm" variant="outline" onClick={() => onEditar(orden.id)}>
              {orden.estado === "aceptada" ? "Corregir error" : "Editar parámetros"}
            </Button>
          )}
          {!enTabla && onEditar && orden.estado === "rechazada" && !accion && (
            <Button size="sm" variant="outline" onClick={() => setAccion("reenviar")}>
              Reenviar sin cambios
            </Button>
          )}
          {canReview && orden.estado === "pendiente" && !accion && (
            <>
              <Button size="sm" variant="outline" onClick={() => setAccion("rechazar")}>
                Rechazar
              </Button>
              <Button size="sm" onClick={() => setAccion("aceptar")}>
                Aprobar
              </Button>
            </>
          )}
        </div>
      </div>

      {errorHoja && <p role="alert" className="mt-2 text-xs text-destructive">{errorHoja}</p>}
      {hoja && (
        <PdfPreviewModal
          pdf={hoja.pdf}
          nombreArchivo={`${orden.numero}${hoja.aprobada ? "-aprobada" : ""}.pdf`}
          descripcion={hoja.aprobada ? "Copia tal como la aprobó la ejecutiva" : "Hoja de la orden con los datos actuales"}
          onClose={() => setHoja(null)}
        />
      )}

      {orden.kilos_a_producir != null && (
        <p className="mt-2 text-sm">Kilos a producir: <strong>{numero(orden.kilos_a_producir)} kg</strong></p>
      )}

      {orden.modificados && <CambiosProduccion cambios={orden} nota={orden.nota_produccion} />}

      {verDatos && <DatosOrden ordenId={orden.id} />}

      {orden.observaciones && !(enTabla && orden.estado === "rechazada") && (
        <p className="mt-2 text-xs text-muted-foreground">
          {{ pendiente: "Motivo del rechazo anterior", rechazada: "Motivo del rechazo", aceptada: "Observaciones" }[orden.estado]}: {orden.observaciones}
        </p>
      )}
      {orden.estado === "pendiente" && orden.motivo_reenvio && (
        <p className="mt-1 text-xs font-medium">
          Producción la reenvió sin cambios: {orden.motivo_reenvio}
        </p>
      )}

      {accion && (
        <div className="mt-3 space-y-2">
          {accion === "aceptar" ? (
            <p className="text-sm">
              ¿Aprobar la orden {orden.numero}? Quedará cerrada. Si Producción corrige un error, volverás a revisarla.
            </p>
          ) : (
            <label className="block text-xs font-medium text-muted-foreground">
              {accion === "rechazar" ? "Motivo del rechazo *" : "¿Por qué no hace falta corregirla? *"}
              <textarea
                value={motivo}
                onChange={(event) => setMotivo(event.target.value)}
                rows={2}
                className="mt-1 w-full rounded-md border border-border bg-background p-2 text-sm text-foreground"
              />
            </label>
          )}
          {envio.isError && (
            <p role="alert" className="text-sm text-destructive">
              {envio.error instanceof Error
                ? envio.error.message
                : "No se pudo registrar la revisión."}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={envio.isPending}
              onClick={() => {
                setAccion(null);
                envio.reset();
              }}
            >
              Cancelar
            </Button>
            <Button
              size="sm"
              variant={accion === "rechazar" ? "destructive" : "primary"}
              loading={envio.isPending}
              disabled={accion !== "aceptar" && !motivo.trim()}
              onClick={confirmar}
            >
              {{ aceptar: "Confirmar aprobación", rechazar: "Confirmar rechazo", reenviar: "Reenviar a la ejecutiva" }[accion]}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
