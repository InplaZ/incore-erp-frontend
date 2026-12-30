import { useState } from "react";
import { Plus } from "lucide-react";

import { useAuthStore } from "@/app/store/auth.store";
import { formatDate } from "@/features/comercial/utils/comercial.formatters";

import { useAccionReclamo, useCorregirSolucion, usePersonas, useResponsables } from "../reclamos.hooks";
import { hoy, SOLUCIONES } from "../reclamos.model";
import type { Reclamo, TareaReclamo } from "../reclamos.types";
import DatosSolucion from "./DatosSolucion";
import Etapa from "./Etapa";
import { ETIQUETA, PRIMARIO, SECUNDARIO } from "./estilos";
import VentanaCampos, { type DefinicionCampo, type Valores } from "./VentanaCampos";

type Ventana = { tipo: "proponer" | "corregir" | "ejecutar" | "tarea" } | { tipo: "completar" | "cancelar"; tarea: TareaReclamo };
const ESTADO_TAREA = { pendiente: "Pendiente", completada: "Completada", cancelada: "Cancelada" };

/** Qué se hará por el cliente, con sus tareas. Aparece cuando la investigación concluye que procede. */
export default function SolucionReclamo({ reclamo, onListo }: { reclamo: Reclamo; onListo: (texto: string) => void }) {
  const usuario = useAuthStore((state) => state.user?.id ?? null);
  const accion = useAccionReclamo();
  const corregir = useCorregirSolucion();
  const [ventana, setVentana] = useState<Ventana | null>(null);
  const editando = ventana?.tipo === "proponer" || ventana?.tipo === "corregir";
  const responsables = useResponsables(editando);
  const personas = usePersonas(ventana?.tipo === "tarea");

  const puede = reclamo.acciones_permitidas;
  const solucion = reclamo.soluciones.find((item) => item.ciclo === reclamo.ciclo && item.estado !== "descartada");
  const descartadas = reclamo.soluciones.filter((item) => item.ciclo === reclamo.ciclo && item.estado === "descartada");
  if (!solucion && descartadas.length === 0 && !puede.includes("proponer_solucion") && reclamo.estado !== "en_solucion") return null;

  const actua = solucion?.estado === "pendiente" && !reclamo.en_espera && reclamo.estado === "en_solucion";
  const pendientes = solucion?.acciones.filter((tarea) => tarea.estado === "pendiente").length ?? 0;
  const tengoTarea = actua && solucion.responsable !== usuario && solucion.acciones.some((tarea) => tarea.estado === "pendiente" && tarea.responsable === usuario);
  const terminar = (texto: string) => { setVentana(null); onListo(texto); };
  const enviar = (ruta: string, texto: string) => async (valores: Valores) => {
    await accion.mutateAsync({ id: reclamo.id, ruta, datos: valores });
    terminar(texto);
  };

  const camposSolucion = (): DefinicionCampo[] => [
    { nombre: "tipo", etiqueta: "¿Qué se hará?", tipo: "lista", opciones: SOLUCIONES },
    { nombre: "descripcion", etiqueta: "Detalle", tipo: "area", maximo: 2000, ejemplo: "Ej. Reponer 500 bolsas del mismo diseño" },
    // Quien investigó corrige la propuesta, pero no cambia al responsable.
    ...(ventana?.tipo === "proponer" || puede.includes("cambiar_responsable")
      ? [{ nombre: "responsable", etiqueta: "¿Quién se encarga?", tipo: "persona", personas: responsables.data, cargando: responsables.isLoading } as const] : []),
    { nombre: "fecha_compromiso", etiqueta: "¿Para cuándo?", tipo: "fecha", desde: ventana?.tipo === "proponer" ? hoy() : undefined },
    { nombre: "referencia", etiqueta: "Referencia", tipo: "texto", opcional: true, maximo: 100, ejemplo: "Ej. Número de pedido o nota de crédito", ayuda: "Solo se anota: no crea pedidos ni mueve importes." },
  ];

  return (
    <>
      <Etapa
        reclamo={reclamo} etapa="solucion" titulo="Solución" abierta={reclamo.turno === undefined}
        resumen={solucion ? `${solucion.tipo_label} · ${solucion.estado_label} · ${solucion.responsable_nombre}` : "Sin proponer"}
        aviso={tengoTarea ? "Tienes una tarea pendiente" : undefined}
      >
        {solucion ? <DatosSolucion solucion={solucion} /> : <p className="text-sm text-muted-foreground">{descartadas.length > 0 ? "Falta definir otra solución: qué se hará por el cliente, quién se encarga y para cuándo." : "Falta definir qué se hará por el cliente, quién se encarga y para cuándo."}</p>}

        {solucion && (solucion.acciones.length > 0 || puede.includes("crear_tarea")) && (
          <div className="border-t border-border pt-4">
            <h3 className={ETIQUETA}>Tareas</h3>
            {solucion.acciones.length === 0 && <p className="text-sm text-muted-foreground">Ninguna. Agrégalas solo si hace falta repartir el trabajo.</p>}
            <ul className="divide-y divide-border">
              {solucion.acciones.map((tarea) => {
                const responsable = solucion.responsable === usuario;
                const abierta = actua && tarea.estado === "pendiente";
                return (
                  <li key={tarea.id} className="flex flex-wrap items-start justify-between gap-2 py-2 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className={`break-words ${tarea.estado === "cancelada" ? "text-muted-foreground line-through" : "text-foreground"}`}>{tarea.descripcion}</p>
                      <p className="text-xs text-muted-foreground">{tarea.responsable_nombre} · {tarea.estado === "pendiente" ? `Para el ${formatDate(tarea.fecha_compromiso)}` : ESTADO_TAREA[tarea.estado]}{tarea.resultado && `: ${tarea.resultado}`}</p>
                    </div>
                    {abierta && (
                      <div className="flex gap-3 text-xs font-medium">
                        {(responsable || tarea.responsable === usuario) && <button type="button" aria-label={`Completar ${tarea.descripcion}`} onClick={() => setVentana({ tipo: "completar", tarea })} className="text-primary hover:underline">Completar</button>}
                        {responsable && <button type="button" aria-label={`Cancelar ${tarea.descripcion}`} onClick={() => setVentana({ tipo: "cancelar", tarea })} className="text-muted-foreground hover:text-destructive hover:underline">Cancelar</button>}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {puede.includes("crear_tarea") && <button type="button" onClick={() => setVentana({ tipo: "tarea" })} className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"><Plus className="h-4 w-4" />Agregar tarea</button>}
          </div>
        )}

        {(puede.includes("proponer_solucion") || puede.includes("ejecutar_solucion") || puede.includes("corregir_solucion")) && (
          <div className="flex flex-wrap items-center gap-2">
            {puede.includes("proponer_solucion") && <button type="button" onClick={() => setVentana({ tipo: "proponer" })} className={PRIMARIO}>Proponer solución</button>}
            {puede.includes("ejecutar_solucion") && <button type="button" onClick={() => setVentana({ tipo: "ejecutar" })} disabled={pendientes > 0} className={`${PRIMARIO} disabled:opacity-50`}>Marcar como ejecutada</button>}
            {puede.includes("corregir_solucion") && <button type="button" onClick={() => setVentana({ tipo: "corregir" })} className={SECUNDARIO}>Corregir solución</button>}
            {puede.includes("ejecutar_solucion") && pendientes > 0 && <p className="text-xs text-muted-foreground">Antes hay que terminar las tareas pendientes.</p>}
          </div>
        )}

        {descartadas.length > 0 && (
          <details className="border-t border-border pt-4 text-sm">
            <summary className="cursor-pointer font-medium text-primary">Soluciones descartadas ({descartadas.length})</summary>
            <div className="mt-3 space-y-4">{descartadas.map((item) => <DatosSolucion key={item.id} solucion={item} />)}</div>
          </details>
        )}
      </Etapa>

      {ventana?.tipo === "proponer" && (
        <VentanaCampos titulo="Proponer solución" guardar="Proponer solución" campos={camposSolucion} onGuardar={enviar("solucion", "Solución propuesta")} onClose={() => setVentana(null)} />
      )}
      {ventana?.tipo === "corregir" && solucion && (
        <VentanaCampos
          titulo="Corregir solución" descripcion="El cambio queda en el historial." guardar="Guardar cambios" campos={camposSolucion} onClose={() => setVentana(null)}
          iniciales={{ tipo: solucion.tipo, descripcion: solucion.descripcion, responsable: String(solucion.responsable), fecha_compromiso: solucion.fecha_compromiso, referencia: solucion.referencia }}
          onGuardar={async (datos) => { await corregir.mutateAsync({ id: reclamo.id, datos }); terminar("Solución corregida"); }}
        />
      )}
      {ventana?.tipo === "ejecutar" && solucion && (
        <VentanaCampos
          titulo="Marcar como ejecutada" descripcion="Después, la ejecutiva consultará al cliente si quedó conforme." guardar="Marcar como ejecutada" onClose={() => setVentana(null)}
          iniciales={{ fecha_ejecucion: hoy(), referencia: solucion.referencia }}
          campos={() => [
            { nombre: "resultado", etiqueta: "¿Qué se hizo?", tipo: "area", maximo: 2000, ejemplo: "Ej. Se entregaron las 500 bolsas" },
            { nombre: "fecha_ejecucion", etiqueta: "¿Cuándo?", tipo: "fecha", hasta: hoy() },
            { nombre: "referencia", etiqueta: "Referencia", tipo: "texto", opcional: true, maximo: 100 },
          ]}
          onGuardar={enviar("ejecutar-solucion", "Solución ejecutada")}
        />
      )}
      {ventana?.tipo === "tarea" && (
        <VentanaCampos
          titulo="Agregar tarea" guardar="Agregar" onClose={() => setVentana(null)}
          campos={() => [
            { nombre: "descripcion", etiqueta: "¿Qué hay que hacer?", tipo: "texto", maximo: 500, ejemplo: "Ej. Producir la reposición" },
            { nombre: "responsable", etiqueta: "¿Quién la hace?", tipo: "persona", personas: personas.data, cargando: personas.isLoading },
            { nombre: "fecha_compromiso", etiqueta: "¿Para cuándo?", tipo: "fecha", desde: hoy() },
          ]}
          onGuardar={enviar("acciones", "Tarea agregada")}
        />
      )}
      {ventana?.tipo === "completar" && (
        <VentanaCampos
          titulo="Completar tarea" descripcion={ventana.tarea.descripcion} guardar="Completar" onClose={() => setVentana(null)}
          campos={() => [{ nombre: "resultado", etiqueta: "¿Qué se hizo?", tipo: "area", maximo: 2000 }]}
          onGuardar={enviar(`acciones/${ventana.tarea.id}/completar`, "Tarea completada")}
        />
      )}
      {ventana?.tipo === "cancelar" && (
        <VentanaCampos
          titulo="Cancelar tarea" descripcion={ventana.tarea.descripcion} guardar="Cancelar tarea" onClose={() => setVentana(null)}
          campos={() => [{ nombre: "motivo", etiqueta: "¿Por qué se cancela?", tipo: "area", maximo: 2000 }]}
          onGuardar={enviar(`acciones/${ventana.tarea.id}/cancelar`, "Tarea cancelada")}
        />
      )}
    </>
  );
}
