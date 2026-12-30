import { useState } from "react";

import VentanaActividad from "@/features/comercial/components/actividades/VentanaActividad";

import { useAccionReclamo, useAsignables, usePersonas } from "../reclamos.hooks";
import { CANALES, erroresDe, hoy } from "../reclamos.model";
import type { CanalReclamo, Involucrado, Reclamo } from "../reclamos.types";
import { Campo, Lista } from "./controles";
import { AREA, CONTROL } from "./estilos";
import SelectorPersona from "./SelectorPersona";

export type TipoAccion = "iniciar" | "reasignar" | "observar" | "esperar" | "no_procede" | "involucrar" | "declararme" | "retirar";

interface Textos {
  ruta: string;
  titulo: string;
  descripcion: string;
  guardar: string;
  listo: string;
  /** Pregunta por la persona, si la acción pide una. */
  persona?: string;
  /** Pregunta por el motivo, si la acción lo pide. */
  motivo?: string;
  ejemplo?: string;
}

const ACCIONES: Record<TipoAccion, Textos> = {
  iniciar: {
    ruta: "iniciar-investigacion", titulo: "Iniciar investigación", guardar: "Iniciar investigación", listo: "Investigación iniciada",
    descripcion: "Los datos del reclamo ya no se podrán corregir.", persona: "¿Quién investiga?",
  },
  reasignar: {
    ruta: "reasignar-investigador", titulo: "Reasignar investigación", guardar: "Reasignar", listo: "Investigación reasignada",
    descripcion: "Quien la reciba empieza de cero. Lo avanzado hasta ahora queda en el historial.", persona: "¿Quién investiga ahora?",
    motivo: "¿Por qué se reasigna?", ejemplo: "Ej. Aprobó el lote reclamado",
  },
  observar: {
    ruta: "observar", titulo: "Devolver para revisar", guardar: "Devolver a quien investigó", listo: "Investigación devuelta",
    descripcion: "La conclusión actual queda en el historial.", motivo: "¿Qué falta o qué hay que revisar?", ejemplo: "Ej. Falta indicar el lote",
  },
  esperar: {
    ruta: "en-espera", titulo: "Poner en espera", guardar: "Poner en espera", listo: "Reclamo en espera",
    descripcion: "No se podrá avanzar hasta reanudarlo.", motivo: "¿Qué se espera?", ejemplo: "Ej. Que el cliente envíe una muestra",
  },
  no_procede: {
    ruta: "no-procede", titulo: "Avisar al cliente y terminar", guardar: "Terminar reclamo", listo: "El reclamo terminó: no procede",
    descripcion: "El reclamo termina como «No procede». Primero hay que informar al cliente.", motivo: "¿Qué se le explicó al cliente?",
    ejemplo: "Ej. La bolsa se usó con un peso mayor al indicado",
  },
  involucrar: {
    ruta: "involucrados", titulo: "Indicar persona involucrada", guardar: "Guardar", listo: "Persona involucrada registrada",
    descripcion: "No podrá investigar este reclamo. Si es quien debía investigarlo, decidirá Gerencia.", persona: "¿Quién está involucrado?",
    motivo: "¿Por qué está involucrado?", ejemplo: "Ej. El cliente reclama por su atención",
  },
  declararme: {
    ruta: "involucrados", titulo: "Tengo un conflicto de interés", guardar: "Declarar conflicto", listo: "Conflicto declarado: decidirá Gerencia",
    descripcion: "No podrás investigar este reclamo. Gerencia lo asumirá o designará a otra persona.",
    motivo: "¿Cuál es el conflicto?", ejemplo: "Ej. Yo aprobé el lote reclamado",
  },
  retirar: {
    ruta: "", titulo: "Retirar persona involucrada", guardar: "Retirar", listo: "Persona retirada",
    descripcion: "Podrá volver a investigar este reclamo. El cambio queda en el historial.", motivo: "¿Por qué se retira?", ejemplo: "Ej. Se indicó por error",
  },
};

/** Todas las acciones de la investigación que piden algo antes de guardar. */
export default function AccionInvestigacionModal({ tipo, reclamo, usuario, involucrado, onClose, onListo }: {
  tipo: TipoAccion;
  reclamo: Reclamo;
  /** Quien usa el sistema, para declarar su propio conflicto. */
  usuario: number | null;
  /** A quién se retira. */
  involucrado?: Involucrado;
  onClose: () => void;
  onListo: (texto: string) => void;
}) {
  const textos = ACCIONES[tipo];
  const accion = useAccionReclamo();
  const asigna = tipo === "iniciar" || tipo === "reasignar";
  const asignables = useAsignables(reclamo.id, asigna);
  const personas = usePersonas(tipo === "involucrar");
  const [elegida, setElegida] = useState<number | null>(null);
  const [motivo, setMotivo] = useState("");
  const [fecha, setFecha] = useState(hoy());
  const [medio, setMedio] = useState<CanalReclamo | "">("");
  const [errores, setErrores] = useState<ReturnType<typeof erroresDe>>({ general: "", campos: {} });
  const { campos } = errores;

  const consulta = asigna ? asignables : personas;
  const actual = reclamo.investigaciones.find((item) => item.ciclo === reclamo.ciclo)?.investigador;
  const yaInvolucrados = reclamo.involucrados.map((item) => item.usuario);
  const opciones = (consulta.data ?? []).filter((item) => (asigna ? item.id !== actual : !yaInvolucrados.includes(item.id)));
  // Si solo puede ser una persona, no hay nada que elegir.
  const persona = elegida ?? (tipo === "iniciar" && opciones.length === 1 ? opciones[0].id : null);
  const incompleto = (textos.persona && !persona) || (textos.motivo && !motivo.trim()) || (tipo === "no_procede" && (!fecha || !medio));

  const guardar = async () => {
    setErrores({ general: "", campos: {} });
    try {
      await accion.mutateAsync({
        id: reclamo.id,
        ruta: tipo === "retirar" ? `involucrados/${involucrado?.id}/retirar` : textos.ruta,
        datos: {
          ...(textos.motivo && { motivo: motivo.trim() }),
          ...(asigna && { investigador: persona }),
          ...(tipo === "involucrar" && { persona }),
          ...(tipo === "declararme" && { persona: usuario }),
          ...(tipo === "no_procede" && { cliente_informado_en: fecha, cliente_informado_medio: medio }),
        },
      });
      onListo(textos.listo);
    } catch (error) {
      setErrores(erroresDe(error));
    }
  };

  return (
    <VentanaActividad
      titulo={textos.titulo} descripcion={involucrado ? `${involucrado.nombre}. ${textos.descripcion}` : textos.descripcion} guardar={textos.guardar} guardando={accion.isPending}
      bloqueado={Boolean(incompleto)} error={errores.general || (consulta.isError ? "No se pudo cargar la lista de personas. Cierra la ventana e inténtalo nuevamente." : "")}
      onClose={onClose} onSubmit={() => void guardar()}
    >
      {textos.persona && (
        <Campo id="accion-persona" etiqueta={textos.persona} error={campos.investigador ?? campos.persona}>
          <SelectorPersona id="accion-persona" personas={opciones} valor={persona} onCambio={setElegida} vacia="Elige a una persona" cargando={consulta.isLoading} disabled={accion.isPending} />
          {asigna && <p className="mt-1 text-xs text-muted-foreground">No aparecen las personas involucradas ni la ejecutiva a cargo del cliente.</p>}
        </Campo>
      )}
      {textos.motivo && (
        <Campo id="accion-motivo" etiqueta={textos.motivo} error={campos.motivo ?? (tipo === "declararme" ? campos.persona : undefined)}>
          <textarea id="accion-motivo" rows={3} value={motivo} maxLength={2000} onChange={(event) => setMotivo(event.target.value)} placeholder={textos.ejemplo} disabled={accion.isPending} className={AREA} />
        </Campo>
      )}
      {tipo === "no_procede" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="accion-fecha" etiqueta="¿Cuándo se le informó?" error={campos.cliente_informado_en}>
            <input id="accion-fecha" type="date" max={hoy()} value={fecha} onChange={(event) => setFecha(event.target.value)} disabled={accion.isPending} className={CONTROL} />
          </Campo>
          <Campo id="accion-medio" etiqueta="¿Por qué medio?" error={campos.cliente_informado_medio}>
            <Lista id="accion-medio" opciones={CANALES} valor={medio} onCambio={setMedio} vacia="Elige el medio" disabled={accion.isPending} />
          </Campo>
        </div>
      )}
    </VentanaActividad>
  );
}
