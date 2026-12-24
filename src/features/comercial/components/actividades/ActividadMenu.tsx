import { useEffect, useRef, useState, type ReactNode } from "react";
import { Ban, CalendarClock, Check, Edit3, History, MessageCircle, MoreVertical, RotateCcw } from "lucide-react";

import Toast from "@/components/ui/Toast";

import { useUpdateActividadComercial } from "../../comercial.hooks";
import type { ActividadComercial, ActividadComercialUpdate } from "../../comercial.types";
import CompletarActividadModal from "./CompletarActividadModal";
import HistorialActividadModal from "./HistorialActividadModal";
import ReprogramarActividadModal from "./ReprogramarActividadModal";

interface ActividadMenuProps {
  actividad: ActividadComercial;
  onEdit?: () => void;
  /** Recibe la actividad como estaba, para poder deshacerlo. */
  onCancelada?: (actividad: ActividadComercial) => void;
  onRegistrarComunicacion?: () => void;
  /** Completar y reprogramar ya se ven como botones en la fila. */
  sinAccionesPrincipales?: boolean;
}

export default function ActividadMenu({ actividad, onEdit, onCancelada, onRegistrarComunicacion, sinAccionesPrincipales }: ActividadMenuProps) {
  const actualizar = useUpdateActividadComercial();
  const [abierto, setAbierto] = useState(false);
  const [ventana, setVentana] = useState<"completar" | "reprogramar" | "historial" | null>(null);
  const [error, setError] = useState("");
  const contenedor = useRef<HTMLDivElement>(null);
  const pendiente = actividad.estado === "pendiente" || actividad.estado === "en_proceso";

  useEffect(() => {
    if (!abierto) return;
    const cerrar = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !contenedor.current?.contains(event.target as Node)) setAbierto(false);
    };
    document.addEventListener("mousedown", cerrar);
    document.addEventListener("keydown", cerrar);
    return () => {
      document.removeEventListener("mousedown", cerrar);
      document.removeEventListener("keydown", cerrar);
    };
  }, [abierto]);

  const cambiar = async (data: ActividadComercialUpdate) => {
    try {
      await actualizar.mutateAsync({ id: actividad.id, data });
      if (data.estado === "cancelada") onCancelada?.(actividad);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Inténtalo nuevamente.");
    }
  };
  const elegir = (accion?: () => void) => () => { setAbierto(false); accion?.(); };

  return (
    <div ref={contenedor} className={`relative shrink-0 ${abierto ? "z-30" : ""}`}>
      <button
        type="button"
        aria-label={`Más acciones para ${actividad.descripcion}`}
        aria-expanded={abierto}
        onClick={() => setAbierto((valor) => !valor)}
        disabled={actualizar.isPending}
        className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-50"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {abierto && (
        <div className="absolute right-0 top-full z-30 mt-1 w-64 rounded-lg border border-border bg-card p-1 shadow-lg">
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
        </div>
      )}
      {ventana === "completar" && <CompletarActividadModal actividad={actividad} onClose={() => setVentana(null)} />}
      {ventana === "reprogramar" && <ReprogramarActividadModal actividad={actividad} onClose={() => setVentana(null)} />}
      {ventana === "historial" && <HistorialActividadModal actividad={actividad} onClose={() => setVentana(null)} />}
      {error && <Toast open type="error" title="No se pudo actualizar la actividad" description={error} onClose={() => setError("")} />}
    </div>
  );
}

function Opcion({ icono, peligro, onClick, children }: { icono: ReactNode; peligro?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-secondary [&>svg]:h-4 [&>svg]:w-4 ${peligro ? "text-destructive" : "text-foreground"}`}
    >
      {icono}{children}
    </button>
  );
}
