import { useState } from "react";
import { Ban, CalendarClock, Check, Edit3, History, MessageCircle, RotateCcw } from "lucide-react";

import Toast from "@/components/ui/Toast";

import { useUpdateActividadComercial } from "../../comercial.hooks";
import type { ActividadComercial, ActividadComercialUpdate } from "../../comercial.types";
import MenuAcciones, { Opcion } from "../MenuAcciones";
import CompletarActividadModal from "./CompletarActividadModal";
import HistorialActividadModal from "./HistorialActividadModal";
import ReprogramarActividadModal from "./ReprogramarActividadModal";

interface ActividadMenuProps {
  actividad: ActividadComercial;
  onEdit?: () => void;
  /** Recibe la actividad como estaba, para poder deshacerlo. */
  onCancelada?: (actividad: ActividadComercial) => void;
  onRegistrarComunicacion?: () => void;
  /** «Registrar contacto» ya se ve en la fila y reprograma. */
  sinAccionesPrincipales?: boolean;
}

export default function ActividadMenu({ actividad, onEdit, onCancelada, onRegistrarComunicacion, sinAccionesPrincipales }: ActividadMenuProps) {
  const actualizar = useUpdateActividadComercial();
  const [ventana, setVentana] = useState<"completar" | "reprogramar" | "historial" | null>(null);
  const [error, setError] = useState("");
  const pendiente = actividad.estado === "pendiente" || actividad.estado === "en_proceso";

  const cambiar = async (data: ActividadComercialUpdate) => {
    try {
      await actualizar.mutateAsync({ id: actividad.id, data });
      if (data.estado === "cancelada") onCancelada?.(actividad);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Inténtalo nuevamente.");
    }
  };
  return (
    <>
      <MenuAcciones etiqueta={`Más acciones para ${actividad.descripcion}`} disabled={actualizar.isPending}>
        {(elegir) => <>
          {pendiente && !sinAccionesPrincipales && <>
            <Opcion icono={<Check />} onClick={elegir(() => setVentana("completar"))}>Completar</Opcion>
            <Opcion icono={<CalendarClock />} onClick={elegir(() => setVentana("reprogramar"))}>Reprogramar</Opcion>
          </>}
          {pendiente && actividad.solicitud_comercial && onRegistrarComunicacion && (
            <Opcion icono={<MessageCircle />} onClick={elegir(onRegistrarComunicacion)}>Registrar comunicación</Opcion>
          )}
          <Opcion icono={<Edit3 />} onClick={elegir(onEdit)}>Editar</Opcion>
          {!pendiente && (
            <Opcion icono={<RotateCcw />} onClick={elegir(() => void cambiar({ estado: "pendiente", fecha_completada: null }))}>Volver a pendiente</Opcion>
          )}
          <Opcion icono={<History />} onClick={elegir(() => setVentana("historial"))}>Ver historial</Opcion>
          {pendiente && <>
            <div className="my-1 border-t border-border" />
            <Opcion icono={<Ban />} peligro onClick={elegir(() => void cambiar({ estado: "cancelada" }))}>Cancelar: ya no es necesaria</Opcion>
          </>}
        </>}
      </MenuAcciones>
      {ventana === "completar" && <CompletarActividadModal actividad={actividad} onClose={() => setVentana(null)} />}
      {ventana === "reprogramar" && <ReprogramarActividadModal actividad={actividad} onClose={() => setVentana(null)} />}
      {ventana === "historial" && <HistorialActividadModal actividad={actividad} onClose={() => setVentana(null)} />}
      {error && <Toast open type="error" title="No se pudo actualizar la actividad" description={error} onClose={() => setError("")} />}
    </>
  );
}
