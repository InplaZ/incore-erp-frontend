import { useState } from "react";

import { useAccionReclamo } from "../reclamos.hooks";
import { CANALES, hoy } from "../reclamos.model";
import type { Reclamo } from "../reclamos.types";
import { RespuestaDelCliente } from "./DatosSolucion";
import { PRIMARIO, SECUNDARIO } from "./estilos";
import VentanaCampos, { type DefinicionCampo, type Valores } from "./VentanaCampos";

/** Qué respondió el cliente, el cierre y la reapertura. */
export default function VerificacionReclamo({ reclamo, onListo }: { reclamo: Reclamo; onListo: (texto: string) => void }) {
  const accion = useAccionReclamo();
  const [ventana, setVentana] = useState<"respuesta" | "intento" | "cerrar" | "reabrir" | null>(null);

  const puede = reclamo.acciones_permitidas;
  const solucion = reclamo.soluciones.find((item) => item.ciclo === reclamo.ciclo && item.estado === "ejecutada");
  const responde = puede.includes("registrar_respuesta");
  if (!solucion && !puede.includes("reabrir")) return null;

  const falta = reclamo.verificacion?.falta_para_sin_respuesta ?? "";
  const intentos = reclamo.verificacion?.intentos ?? 0;
  const desde = solucion?.fecha_ejecucion ?? undefined;
  const respondio = solucion !== undefined && solucion.conformidad !== "pendiente";
  const noConforme = solucion?.conformidad === "no_conforme";
  const enviar = (ruta: string, texto: string) => async (valores: Valores) => {
    await accion.mutateAsync({ id: reclamo.id, ruta, datos: valores });
    setVentana(null);
    onListo(texto);
  };
  const contacto: DefinicionCampo[] = [
    { nombre: "fecha", etiqueta: "¿Cuándo?", tipo: "fecha", desde, hasta: hoy() },
    { nombre: "medio", etiqueta: "¿Por qué medio?", tipo: "lista", opciones: CANALES },
  ];

  return (
    <section className="rounded-xl border border-border bg-card">
      <h2 className="border-b border-border px-5 py-4 text-base font-semibold text-foreground">{solucion ? "Respuesta del cliente" : "Reabrir"}</h2>
      <div className="space-y-4 p-5">
        {solucion && <RespuestaDelCliente solucion={solucion} />}
        {responde && !respondio && <p className="text-xs text-muted-foreground">Intentos de contacto anotados: {intentos}. {falta && <>Si el cliente no responde: {falta.charAt(0).toLowerCase() + falta.slice(1)}</>}</p>}
        {responde && respondio && reclamo.decide_gerencia && !puede.includes("cerrar") && <p role="status" className="text-sm text-foreground">Falta que Gerencia lo cierre, porque la ejecutiva a cargo está involucrada.</p>}
        {!solucion && <p className="text-sm text-muted-foreground">Si el cliente vuelve a reclamar por lo mismo, se puede investigar de nuevo.</p>}
        <div className="flex flex-wrap gap-2">
          {puede.includes("cerrar") && <button type="button" onClick={() => setVentana("cerrar")} className={noConforme ? SECUNDARIO : PRIMARIO}>Cerrar reclamo</button>}
          {responde && <button type="button" onClick={() => setVentana("respuesta")} className={respondio ? SECUNDARIO : PRIMARIO}>{respondio ? "Cambiar respuesta" : "Registrar respuesta"}</button>}
          {responde && !respondio && <button type="button" onClick={() => setVentana("intento")} className={SECUNDARIO}>Anotar intento de contacto</button>}
          {puede.includes("reabrir") && <button type="button" onClick={() => setVentana("reabrir")} className={noConforme && reclamo.estado === "en_verificacion" ? PRIMARIO : SECUNDARIO}>{reclamo.estado === "en_verificacion" ? "Buscar otra solución" : "Reabrir"}</button>}
        </div>
      </div>

      {ventana === "respuesta" && (
        <VentanaCampos
          titulo="Respuesta del cliente" guardar="Guardar respuesta" iniciales={{ fecha: hoy() }} onClose={() => setVentana(null)}
          campos={({ conformidad }) => [
            {
              nombre: "conformidad", etiqueta: "¿Quedó conforme?", tipo: "lista", ayuda: falta && `«No respondió» todavía no está disponible. ${falta}`,
              opciones: { conforme: "Sí, conforme", no_conforme: "No conforme", ...(!falta && { sin_respuesta: "No respondió" }) },
            },
            ...(conformidad === "sin_respuesta" ? [] : contacto),
            { nombre: "detalle", etiqueta: conformidad === "no_conforme" ? "¿Por qué no quedó conforme?" : "Comentario", tipo: "area", opcional: conformidad !== "no_conforme", maximo: 2000 },
          ]}
          onGuardar={enviar("conformidad", "Respuesta registrada")}
        />
      )}
      {ventana === "intento" && (
        <VentanaCampos
          titulo="Anotar intento de contacto" descripcion="Para cuando el cliente no responde. Queda en el historial." guardar="Anotar" iniciales={{ fecha: hoy() }} onClose={() => setVentana(null)}
          campos={() => [...contacto, { nombre: "detalle", etiqueta: "Comentario", tipo: "area", opcional: true, maximo: 500, ejemplo: "Ej. No contesta" }]}
          onGuardar={enviar("intentos", "Intento anotado")}
        />
      )}
      {ventana === "cerrar" && (
        <VentanaCampos
          titulo={`Cerrar ${reclamo.numero}`} descripcion={`Cliente: ${solucion?.conformidad_label.toLowerCase()}. Si vuelve a reclamar, se puede reabrir.`} guardar="Cerrar reclamo" onClose={() => setVentana(null)}
          campos={() => [{ nombre: "motivo", etiqueta: noConforme ? "¿Por qué se cierra si no quedó conforme?" : "Comentario", tipo: "area", opcional: !noConforme, maximo: 2000 }]}
          onGuardar={enviar("cerrar", "Reclamo cerrado")}
        />
      )}
      {ventana === "reabrir" && (
        <VentanaCampos
          titulo={reclamo.estado === "en_verificacion" ? "Buscar otra solución" : `Reabrir ${reclamo.numero}`} descripcion="Empieza un ciclo nuevo. Lo anterior se conserva y ya no se modifica." guardar="Continuar" onClose={() => setVentana(null)}
          iniciales={puede.includes("reabrir_en_solucion") ? {} : { desde: "investigacion" }}
          campos={() => [
            { nombre: "motivo", etiqueta: "¿Por qué?", tipo: "area", maximo: 2000, ejemplo: "Ej. La falla volvió a aparecer" },
            { nombre: "desde", etiqueta: "¿Cómo se continúa?", tipo: "lista", opciones: { investigacion: "Investigar de nuevo", ...(puede.includes("reabrir_en_solucion") && { solucion: "Proponer otra solución" }) } },
          ]}
          onGuardar={enviar("reabrir", "Reclamo reabierto")}
        />
      )}
    </section>
  );
}
