import { useState } from "react";

import Toast from "@/components/ui/Toast";

import { useUpdateActividadComercial } from "../../comercial.hooks";
import type { ActividadComercial } from "../../comercial.types";

/** Confirma que se canceló y permite deshacerlo. `actividad` es como estaba antes. */
export default function AvisoCancelada({ actividad, onClose }: { actividad: ActividadComercial; onClose: () => void }) {
  const actualizar = useUpdateActividadComercial();
  const [error, setError] = useState("");
  const deshacer = async () => {
    try {
      await actualizar.mutateAsync({ id: actividad.id, data: { estado: actividad.estado } });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Inténtalo nuevamente.");
    }
  };
  if (error) return <Toast open type="error" title="No se pudo deshacer" description={error} onClose={onClose} />;
  return (
    <Toast
      open
      title="Actividad cancelada"
      description={`«${actividad.descripcion}» queda guardada en Canceladas.`}
      accion={{ texto: actualizar.isPending ? "Deshaciendo…" : "Deshacer", onClick: () => { if (!actualizar.isPending) void deshacer(); } }}
      // Un poco más que los otros avisos, para alcanzar a deshacer.
      segundos={actualizar.isPending ? undefined : 8}
      onClose={onClose}
    />
  );
}
