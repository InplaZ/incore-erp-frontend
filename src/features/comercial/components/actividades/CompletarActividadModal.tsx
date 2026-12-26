import { useState } from "react";

import { useUpdateActividadComercial } from "@/features/comercial/comercial.hooks";
import type { ActividadComercial } from "@/features/comercial/comercial.types";

import { esRechazo } from "../../agenda.model";
import { rechazoIncompleto, SIN_RECHAZO, useOfertaPorRechazar } from "./CampoRechazo";
import CamposResultado from "./CamposResultado";
import VentanaActividad from "./VentanaActividad";

/** Se monta al abrirse: cada actividad empieza con los campos vacíos. */
export default function CompletarActividadModal({ actividad, onClose, onSuccess }: {
  actividad: ActividadComercial;
  onClose: () => void;
  onSuccess?: (conProximo: boolean, ofertaRechazada: boolean) => void;
}) {
  const actualizar = useUpdateActividadComercial();
  const [resultado, setResultado] = useState("");
  const [proxima, setProxima] = useState<string | null>(null);
  const [rechazo, setRechazo] = useState(SIN_RECHAZO);
  const [error, setError] = useState("");
  const { cargando, sePuede } = useOfertaPorRechazar(actividad.solicitud_comercial);
  const rechaza = esRechazo(resultado) && sePuede;

  const guardar = async () => {
    setError("");
    try {
      await actualizar.mutateAsync({
        id: actividad.id,
        data: {
          estado: "completada",
          fecha_completada: new Date().toISOString(),
          resultado: resultado.trim(),
          fecha_proxima: proxima ? new Date(proxima).toISOString() : null,
          ...(rechaza && rechazo.motivo && { motivo_rechazo: rechazo.motivo, detalle_rechazo: rechazo.detalle.trim() }),
        },
      });
      onSuccess?.(Boolean(proxima), rechaza);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo completar la actividad.");
    }
  };

  return (
    <VentanaActividad
      titulo="Completar actividad"
      descripcion={actividad.descripcion}
      guardar={rechaza ? "Completar y rechazar oferta" : "Completar"}
      guardando={actualizar.isPending}
      bloqueado={!resultado.trim() || (esRechazo(resultado) && cargando) || (rechaza && rechazoIncompleto(rechazo))}
      error={error}
      onClose={onClose}
      onSubmit={() => void guardar()}
    >
      <CamposResultado resultado={resultado} onResultado={setResultado} proxima={proxima} onProxima={setProxima} solicitudId={actividad.solicitud_comercial} rechazo={rechazo} onRechazo={setRechazo} disabled={actualizar.isPending} />
    </VentanaActividad>
  );
}
