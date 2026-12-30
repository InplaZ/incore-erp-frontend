import { useState } from "react";
import { useNavigate } from "react-router-dom";

import Toast from "@/components/ui/Toast";

import type { NotificacionApi } from "./notificaciones.api";
import { rutaNotificacion } from "./notificaciones.rutas";

/** Muestra en pantalla la llamada o visita que se acerca; al cerrarla queda leída en la campanita. */
export default function AvisoRecordatorio({ notificaciones, onLeida }: {
  notificaciones: NotificacionApi[];
  onLeida: (id: number) => void;
}) {
  const navigate = useNavigate();
  // Mientras el servidor la marca como leída, no vuelve a aparecer.
  const [cerradas, setCerradas] = useState<number[]>([]);
  const aviso = notificaciones.find((item) => item.tipo === "recordatorio_actividad" && !item.leida && !cerradas.includes(item.id));
  if (!aviso) return null;

  const cerrar = () => {
    setCerradas((actuales) => [...actuales, aviso.id]);
    onLeida(aviso.id);
  };
  return (
    <Toast
      open
      type="warning"
      title={aviso.titulo}
      description={aviso.mensaje}
      accion={{ texto: "Ver en Mi agenda", onClick: () => { cerrar(); navigate(rutaNotificacion(aviso) ?? "/agenda"); } }}
      onClose={cerrar}
    />
  );
}
