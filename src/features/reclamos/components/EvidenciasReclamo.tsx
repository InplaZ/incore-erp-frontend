import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Download, FileText, ImageOff, Plus } from "lucide-react";

import ConfirmDialog from "@/components/feedback/ConfirmDialog";
import VentanaActividad from "@/features/comercial/components/actividades/VentanaActividad";
import { formatDateTime } from "@/features/comercial/utils/comercial.formatters";

import { archivoDe, useAgregarEvidencia, useArchivoEvidencia, useRetirarEvidencia } from "../reclamos.hooks";
import { erroresDe, esImagen } from "../reclamos.model";
import type { EvidenciaReclamo, Reclamo } from "../reclamos.types";
import { Campo } from "./controles";
import { CONTROL } from "./estilos";
import SelectorArchivos, { ImagenLocal } from "./SelectorArchivos";

export default function EvidenciasReclamo({ reclamo }: { reclamo: Reclamo }) {
  const queryClient = useQueryClient();
  const retirar = useRetirarEvidencia();
  const [agregando, setAgregando] = useState(false);
  const [porRetirar, setPorRetirar] = useState<EvidenciaReclamo | null>(null);
  const [verRetiradas, setVerRetiradas] = useState(false);
  const [error, setError] = useState("");

  const puede = reclamo.acciones_permitidas.includes("agregar_evidencia");
  const puedeRetirar = reclamo.acciones_permitidas.includes("retirar_evidencia");
  const retiradas = reclamo.evidencias.filter((item) => !item.activo).length;
  const visibles = reclamo.evidencias.filter((item) => item.activo || verRetiradas);

  const abrir = async (evidencia: EvidenciaReclamo, descargar: boolean) => {
    setError("");
    try {
      const url = URL.createObjectURL(await queryClient.fetchQuery(archivoDe(reclamo.id, evidencia)));
      const enlace = document.createElement("a");
      enlace.href = url;
      if (descargar) enlace.download = evidencia.nombre_archivo;
      else { enlace.target = "_blank"; enlace.rel = "noopener"; }
      enlace.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      setError(`No se pudo abrir ${evidencia.nombre_archivo}.`);
    }
  };

  const confirmarRetiro = async () => {
    if (!porRetirar) return;
    setError("");
    try {
      await retirar.mutateAsync({ id: reclamo.id, evidencia: porRetirar.id });
    } catch (fallo) {
      setError(erroresDe(fallo).general);
    }
    setPorRetirar(null);
  };

  return (
    <section className="rounded-xl border border-border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
        <h2 className="text-base font-semibold text-foreground">Evidencias</h2>
        {puede && <button type="button" onClick={() => setAgregando(true)} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"><Plus className="h-4 w-4" />Agregar foto o PDF</button>}
      </header>
      {error && <p role="alert" className="mx-5 mt-4 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>}
      {visibles.length === 0 ? <p className="px-5 py-8 text-center text-sm text-muted-foreground">{retiradas ? "No hay evidencias vigentes." : "Todavía no hay fotos ni documentos."}</p> : (
        <ul className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3">
          {visibles.map((item) => (
            <li key={item.id} className={`flex min-w-0 flex-col overflow-hidden rounded-lg border border-border ${item.activo ? "" : "bg-secondary/50"}`}>
              <button type="button" onClick={() => void abrir(item, false)} aria-label={`Ver ${item.nombre_archivo}`} className={`flex h-32 items-center justify-center overflow-hidden bg-secondary text-muted-foreground ${item.activo ? "" : "opacity-50"}`}>
                {esImagen(item.nombre_archivo) ? <Miniatura reclamo={reclamo.id} evidencia={item} /> : <FileText className="h-10 w-10" />}
              </button>
              <div className="flex flex-1 flex-col gap-1 p-3 text-xs text-muted-foreground">
                <p className="truncate text-sm font-medium text-foreground" title={item.nombre_archivo}>{item.nombre_archivo}</p>
                {item.descripcion && <p className="break-words text-sm text-foreground">{item.descripcion}</p>}
                <p>{item.creado_por_nombre} · {formatDateTime(item.created_at)}</p>
                <div className="mt-auto flex items-center gap-3 pt-1 font-medium">
                  {!item.activo && <span className="rounded-full bg-secondary px-2 py-0.5 text-foreground">Retirada</span>}
                  <button type="button" onClick={() => void abrir(item, true)} aria-label={`Descargar ${item.nombre_archivo}`} className="inline-flex items-center gap-1 text-primary hover:underline"><Download className="h-3.5 w-3.5" />Descargar</button>
                  {puedeRetirar && item.activo && <button type="button" onClick={() => setPorRetirar(item)} aria-label={`Retirar ${item.nombre_archivo}`} className="hover:text-destructive hover:underline">Retirar</button>}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {retiradas > 0 && <p className="border-t border-border px-5 py-3 text-sm"><button type="button" onClick={() => setVerRetiradas((actual) => !actual)} className="font-medium text-primary hover:underline">{verRetiradas ? "Ocultar retiradas" : `Ver retiradas (${retiradas})`}</button></p>}

      {agregando && <AgregarEvidencia reclamo={reclamo} onClose={() => setAgregando(false)} />}
      <ConfirmDialog
        open={porRetirar !== null} title="Retirar evidencia" confirmText="Retirar" loading={retirar.isPending}
        description={`«${porRetirar?.nombre_archivo}» dejará de contar como evidencia. El archivo se conserva y el retiro queda en el historial.`}
        onConfirm={() => void confirmarRetiro()} onCancel={() => setPorRetirar(null)}
      />
    </section>
  );
}

function Miniatura({ reclamo, evidencia }: { reclamo: number; evidencia: EvidenciaReclamo }) {
  const { data, isError } = useArchivoEvidencia(reclamo, evidencia);
  if (isError) return <ImageOff className="h-8 w-8" />;
  if (!data) return <span className="text-xs">Cargando…</span>;
  return <ImagenLocal archivo={data} alt="" className="h-full w-full object-cover" />;
}

function AgregarEvidencia({ reclamo, onClose }: { reclamo: Reclamo; onClose: () => void }) {
  const agregar = useAgregarEvidencia();
  const [archivos, setArchivos] = useState<File[]>([]);
  const [descripcion, setDescripcion] = useState("");
  const [error, setError] = useState("");

  const guardar = async () => {
    setError("");
    try {
      await agregar.mutateAsync({ id: reclamo.id, archivo: archivos[0], descripcion: descripcion.trim() });
      onClose();
    } catch (fallo) {
      const { general, campos } = erroresDe(fallo);
      setError(campos.archivo ?? campos.descripcion ?? general);
    }
  };

  return (
    <VentanaActividad titulo="Agregar evidencia" descripcion={`${reclamo.numero} · ${reclamo.cliente_nombre}`} guardar="Agregar" guardando={agregar.isPending} bloqueado={archivos.length === 0} error={error} onClose={onClose} onSubmit={() => void guardar()}>
      <SelectorArchivos etiqueta="Foto o PDF" archivos={archivos} maximo={1} onCambio={setArchivos} disabled={agregar.isPending} />
      <Campo id="evidencia-descripcion" etiqueta="¿Qué muestra? (opcional)">
        <input id="evidencia-descripcion" value={descripcion} maxLength={300} onChange={(event) => setDescripcion(event.target.value)} placeholder="Ej. Sello abierto, lote 12" disabled={agregar.isPending} className={CONTROL} />
      </Campo>
    </VentanaActividad>
  );
}
