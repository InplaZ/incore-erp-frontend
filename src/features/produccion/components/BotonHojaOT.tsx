import { useState } from "react";
import PdfPreviewModal from "@/features/productos/PDFPreViewModal";
import { ordenesTrabajoApi } from "../ordenes-trabajo-api";

/** Abre la hoja de la OT con lo registrado hasta ahora. */
export function BotonHojaOT({ ordenId, numero, texto = "Hoja de OT", className = "pid-btn mini" }: { ordenId: number; numero: string; texto?: string; className?: string }) {
  const [pdf, setPdf] = useState<Blob | null>(null);
  const [estado, setEstado] = useState<"" | "cargando" | "error">("");

  const abrir = async () => {
    setEstado("cargando");
    try {
      setPdf(await ordenesTrabajoApi.obtenerHoja(ordenId));
      setEstado("");
    } catch {
      setEstado("error");
    }
  };

  return (
    <>
      <button type="button" className={className} disabled={estado === "cargando"} onClick={() => void abrir()}>
        {estado === "cargando" ? "Abriendo…" : estado === "error" ? "No se pudo abrir. Reintentar" : texto}
      </button>
      {pdf && (
        <PdfPreviewModal
          pdf={pdf}
          nombreArchivo={`${numero}.pdf`}
          descripcion="Hoja de la orden con lo registrado hasta ahora"
          onClose={() => setPdf(null)}
        />
      )}
    </>
  );
}
