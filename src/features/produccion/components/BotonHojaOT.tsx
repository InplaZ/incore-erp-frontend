import { useState } from "react";
import PdfPreviewModal from "@/features/productos/PDFPreViewModal";
import { ordenesTrabajoApi } from "../ordenes-trabajo-api";

/** Abre la hoja de la OT con lo registrado hasta ahora. */
export function BotonHojaOT({ ordenId, numero }: { ordenId: number; numero: string }) {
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
      <button type="button" className="pid-btn mini" disabled={estado === "cargando"} onClick={() => void abrir()}>
        {estado === "cargando" ? "Abriendo…" : estado === "error" ? "No se pudo abrir. Reintentar" : "Hoja de OT"}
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
