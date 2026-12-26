import { useState } from "react";

import { useUpdateActividadComercial } from "@/features/comercial/comercial.hooks";
import type { ActividadComercial } from "@/features/comercial/comercial.types";

import CampoFechaRapida from "./CampoFechaRapida";
import VentanaActividad from "./VentanaActividad";

export default function ReprogramarActividadModal({ actividad, onClose, onSuccess }: {
  actividad: ActividadComercial;
  onClose: () => void;
  onSuccess?: (fecha: Date) => void;
}) {
  const actualizar = useUpdateActividadComercial();
  const [fecha, setFecha] = useState("");
  const [error, setError] = useState("");

  const guardar = async () => {
    setError("");
    try {
      await actualizar.mutateAsync({ id: actividad.id, data: { fecha_programada: new Date(fecha).toISOString() } });
      onSuccess?.(new Date(fecha));
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo reprogramar la actividad.");
    }
  };

  return (
    <VentanaActividad
      titulo="Reprogramar actividad"
      descripcion={actividad.descripcion}
      guardar="Reprogramar"
      guardando={actualizar.isPending}
      bloqueado={!fecha}
      error={error}
      onClose={onClose}
      onSubmit={() => void guardar()}
    >
      <CampoFechaRapida id="actividad-nueva-fecha" etiqueta="¿Para cuándo?" valor={fecha} onCambio={setFecha} disabled={actualizar.isPending} />
    </VentanaActividad>
  );
}
