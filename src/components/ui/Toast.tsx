import { useEffect, useEffectEvent } from "react";
import { AlertCircle, AlertTriangle, CheckCircle, X } from "lucide-react";

const ESTILOS = {
  success: { Icono: CheckCircle, borde: "border-green-600", fondo: "bg-green-600" },
  warning: { Icono: AlertTriangle, borde: "border-amber-600", fondo: "bg-amber-600" },
  error: { Icono: AlertCircle, borde: "border-red-600", fondo: "bg-red-600" },
};

interface ToastProps {
  open: boolean;
  title: string;
  description?: string;
  type?: keyof typeof ESTILOS;
  /** Un botón dentro del aviso, por ejemplo «Deshacer». */
  accion?: { texto: string; onClick: () => void };
  /** Una acción en curso: el aviso no se cierra hasta que termine. */
  enCurso?: boolean;
  onClose: () => void;
}

/** Lo que salió bien se cierra solo; con más tiempo si hay que leer o tocar algo. Lo demás espera a que lo cierren. */
const segundosDe = (type: keyof typeof ESTILOS, description = "", conAccion = false) =>
  type !== "success" ? null : conAccion ? 8 : description.length > 80 ? 7 : 4;

/** Aviso centrado en la parte superior de la pantalla. */
export default function Toast({
  open,
  title,
  description,
  type = "success",
  accion,
  enCurso = false,
  onClose,
}: ToastProps) {
  const cerrar = useEffectEvent(onClose);
  const segundos = enCurso ? null : segundosDe(type, description, Boolean(accion));
  useEffect(() => {
    if (!open || !segundos) return;
    const espera = setTimeout(() => cerrar(), segundos * 1000);
    return () => clearTimeout(espera);
  }, [open, segundos, title, description]);

  if (!open) return null;

  const { Icono, borde, fondo } = ESTILOS[type];

  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={`fixed inset-x-4 top-6 z-[100] mx-auto max-w-lg rounded-xl border-2 bg-card p-5 shadow-2xl ${borde}`}
    >
      <div className="flex items-start gap-4">
        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${fondo}`}>
          <Icono className="h-7 w-7 text-white" />
        </div>

        <div className="min-w-0 flex-1 break-words">
          <h3 className="text-lg font-semibold text-foreground">
            {title}
          </h3>

          {description && (
            <p className="mt-1 text-base text-foreground">
              {description}
            </p>
          )}
          {accion && (
            <button type="button" onClick={accion.onClick} className="mt-2 text-base font-semibold text-primary hover:underline">
              {accion.texto}
            </button>
          )}
        </div>

        <button
          type="button"
          aria-label="Cerrar notificación"
          onClick={onClose}
          className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
