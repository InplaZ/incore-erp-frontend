import { useState } from "react";

import VentanaActividad from "@/features/comercial/components/actividades/VentanaActividad";

import { useAnularReclamo } from "../reclamos.hooks";
import { erroresDe } from "../reclamos.model";
import type { Reclamo } from "../reclamos.types";
import { Campo } from "./controles";
import { AREA } from "./estilos";

export default function AnularReclamoModal({ reclamo, onClose, onAnulado }: { reclamo: Reclamo; onClose: () => void; onAnulado: () => void }) {
  const anular = useAnularReclamo();
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");

  const guardar = async () => {
    setError("");
    try {
      await anular.mutateAsync({ id: reclamo.id, motivo: motivo.trim() });
      onAnulado();
    } catch (fallo) {
      const { general, campos } = erroresDe(fallo);
      setError(campos.motivo ?? general);
    }
  };

  return (
    <VentanaActividad
      titulo={`Anular ${reclamo.numero}`} descripcion="Solo para registros hechos por error o repetidos. No se puede deshacer; el reclamo queda en el historial."
      guardar="Anular reclamo" guardando={anular.isPending} bloqueado={!motivo.trim()} error={error} onClose={onClose} onSubmit={() => void guardar()}
    >
      <Campo id="anular-motivo" etiqueta="¿Por qué se anula?">
        <textarea id="anular-motivo" rows={3} value={motivo} onChange={(event) => setMotivo(event.target.value)} placeholder="Ej. Se registró dos veces" disabled={anular.isPending} className={AREA} />
      </Campo>
    </VentanaActividad>
  );
}
