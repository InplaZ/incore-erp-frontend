import { Paperclip, X } from "lucide-react";
import { atajosRecordatorio, detalleDelEnvio, type MedioEnvioComercial } from "../../utils/entrega";

export type { MedioEnvioComercial };

const MEDIOS: Array<[MedioEnvioComercial, string]> = [
  ["whatsapp", "WhatsApp"], ["email", "Correo"], ["telefono", "Teléfono"],
  ["presencial", "Presencial"], ["videollamada", "Videollamada"], ["otro", "Otro"],
];
const TITULO = "mb-3 text-sm font-semibold text-slate-900";
const CAMPO = "mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800";
const opcion = (elegida: boolean) => `rounded-full border px-3 py-1.5 text-xs font-medium ${elegida ? "border-blue-700 bg-blue-700 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`;

export default function RegistrarEnvioComercialModal({
  open, pending, medio, detalle, archivo, recordatorio, fechaRecordatorio, horaRecordatorio, error,
  onClose, onMedio, onDetalle, onArchivo, onFileError, onRecordatorio, onFechaRecordatorio, onHoraRecordatorio, onConfirm,
}: {
  open: boolean;
  pending: boolean;
  medio: MedioEnvioComercial;
  detalle: string;
  archivo: File | null;
  recordatorio: boolean;
  fechaRecordatorio: string;
  horaRecordatorio: string;
  error: string;
  onClose: () => void;
  onMedio: (medio: MedioEnvioComercial) => void;
  onDetalle: (detalle: string) => void;
  onArchivo: (archivo: File | null) => void;
  onFileError: (error: string) => void;
  onRecordatorio: (recordatorio: boolean) => void;
  onFechaRecordatorio: (fecha: string) => void;
  onHoraRecordatorio: (hora: string) => void;
  onConfirm: () => void;
}) {
  if (!open) return null;
  const selectFile = (file: File | null, input: HTMLInputElement) => {
    if (file && file.size > 1_572_864) { input.value = ""; onArchivo(null); return "El comprobante no puede superar 1,5 MB."; }
    if (file && !/\.(png|jpe?g|webp|pdf)$/i.test(file.name)) { input.value = ""; onArchivo(null); return "Adjunte un archivo PNG, JPG, WEBP o PDF."; }
    onArchivo(file);
    return "";
  };
  const detalleFinal = detalleDelEnvio(medio, detalle);
  const opcional = <span className="font-normal text-slate-500">(opcional)</span>;
  return <div className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4">
    <section role="dialog" aria-modal="true" aria-labelledby="registro-envio-titulo" className="flex max-h-[96dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-border bg-white shadow-2xl sm:rounded-2xl">
      <header className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4"><h2 id="registro-envio-titulo" className="font-semibold text-slate-900">Guardar y registrar envío al cliente</h2><button type="button" onClick={onClose} disabled={pending} aria-label="Cerrar" className="text-xl text-slate-400 disabled:opacity-50"><X className="h-5 w-5" /></button></header>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <section aria-labelledby="envio-evidencia">
          <h3 id="envio-evidencia" className={TITULO}>1. Cómo se envió</h3>
          <div role="group" aria-label="Medio de envío" className="flex flex-wrap gap-2">
            {MEDIOS.map(([valor, etiqueta]) => <button key={valor} type="button" aria-pressed={medio === valor} onClick={() => onMedio(valor)} className={opcion(medio === valor)}>{etiqueta}</button>)}
          </div>
          <label className="mt-4 block text-xs font-semibold text-slate-600">Detalle {medio !== "otro" && opcional}
            <textarea value={detalle} onChange={(event) => onDetalle(event.target.value)} rows={2} placeholder={medio === "otro" ? "Describe cómo se envió la oferta" : "Ej.: se la envié al encargado de compras y confirmó que la recibió"} className={`${CAMPO} resize-y`} />
          </label>
          {!detalle.trim() && detalleFinal && <p className="mt-1 text-xs text-slate-500">Si lo dejas vacío, se registra «{detalleFinal}».</p>}
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <label title="PNG, JPG, WEBP o PDF" className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-700 focus-within:ring-2 focus-within:ring-blue-300 hover:bg-slate-50">
              <Paperclip className="h-4 w-4" /> {archivo ? "Cambiar comprobante" : "Adjuntar comprobante"}
              <input type="file" accept=".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf" onChange={(event) => { onFileError(selectFile(event.target.files?.[0] ?? null, event.target)); event.target.value = ""; }} className="sr-only" />
            </label>
            {archivo
              ? <span className="min-w-0 break-all text-slate-700">{archivo.name} <button type="button" onClick={() => onArchivo(null)} className="font-semibold text-red-700 hover:underline">Quitar</button></span>
              : <span>Opcional · imagen o PDF, máx. 1,5 MB</span>}
          </div>
        </section>
        <section aria-labelledby="envio-seguimiento" className="border-t border-slate-200 pt-5">
          <h3 id="envio-seguimiento" className={TITULO}>2. Seguimiento</h3>
          <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={recordatorio} onChange={(event) => onRecordatorio(event.target.checked)} className="h-4 w-4" /> Recordarme hablar con el cliente</label>
          {recordatorio && <div className="ml-2 mt-3 space-y-3 border-l-2 border-blue-200 pl-4">
            <div role="group" aria-label="Atajos de fecha" className="flex flex-wrap gap-2">
              {atajosRecordatorio().map(({ nombre, fecha, hora }) => {
                const elegido = fechaRecordatorio === fecha && horaRecordatorio === hora;
                return <button key={nombre} type="button" aria-pressed={elegido} onClick={() => { onFechaRecordatorio(fecha); onHoraRecordatorio(hora); }} className={opcion(elegido)}>{nombre}</button>;
              })}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-semibold text-slate-600">Fecha<input type="date" required value={fechaRecordatorio} onChange={(event) => onFechaRecordatorio(event.target.value)} className={CAMPO} /></label>
              <label className="text-xs font-semibold text-slate-600">Hora<input type="time" required value={horaRecordatorio} onChange={(event) => onHoraRecordatorio(event.target.value)} className={CAMPO} /></label>
            </div>
            <p className="text-xs text-slate-500">Sin respuesta, la oferta se cierra sola a los 3 días.</p>
          </div>}
        </section>
      </div>
      <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-white px-5 py-4"><p className="mr-auto text-xs text-slate-500">La oferta pasará a «Enviada».</p><button type="button" disabled={pending} onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm text-slate-700">Cancelar</button><button type="button" disabled={pending || !detalleFinal} onClick={onConfirm} className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{pending ? "Registrando…" : "Confirmar envío"}</button></footer>
    </section>
  </div>;
}
