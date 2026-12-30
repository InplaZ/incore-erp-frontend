import { useState } from "react";
import { ShieldAlert, UserX } from "lucide-react";

import { useAuthStore } from "@/app/store/auth.store";

import { useAccionReclamo, useGuardarAvance } from "../reclamos.hooks";
import { CAUSAS, erroresDe } from "../reclamos.model";
import type { AccionReclamo, CausaReclamo, InvestigacionReclamo as Investigacion, Involucrado, Reclamo } from "../reclamos.types";
import ResultadoInvestigacion from "./ResultadoInvestigacion";
import AccionInvestigacionModal, { type TipoAccion } from "./AccionInvestigacionModal";
import { Campo, Lista } from "./controles";
import Etapa from "./Etapa";
import { AREA, ETIQUETA, PRIMARIO, SECUNDARIO } from "./estilos";
import MasOpciones from "./MasOpciones";

/** Botones a la vista, en el orden en que se usan. */
const BOTONES: { accion: AccionReclamo; tipo: TipoAccion; texto: string }[] = [
  { accion: "iniciar_investigacion", tipo: "iniciar", texto: "Iniciar investigación" },
  { accion: "no_procede", tipo: "no_procede", texto: "Avisar al cliente y terminar" },
  { accion: "observar_investigacion", tipo: "observar", texto: "Devolver para revisar" },
];
const REASIGNAR = { accion: "reasignar_investigador", tipo: "reasignar", texto: "Reasignar investigación" } as const;
const POCO_USADAS: typeof BOTONES = [
  { accion: "indicar_involucrado", tipo: "involucrar", texto: "Indicar persona involucrada" },
  { accion: "declarar_conflicto", tipo: "declararme", texto: "Tengo un conflicto de interés" },
];
const PROCEDE = [{ valor: true, texto: "Sí procede" }, { valor: false, texto: "No procede" }];

export default function InvestigacionReclamo({ reclamo, onListo }: { reclamo: Reclamo; onListo: (texto: string) => void }) {
  const usuario = useAuthStore((state) => state.user?.id ?? null);
  const [ventana, setVentana] = useState<{ tipo: TipoAccion; involucrado?: Involucrado } | null>(null);

  const puede = reclamo.acciones_permitidas;
  const delCiclo = reclamo.investigaciones.find((item) => item.ciclo === reclamo.ciclo);
  // Si se reabrió solo para buscar otra solución, vale la última conclusión.
  const investigacion = delCiclo ?? (reclamo.estado === "en_investigacion" ? undefined : reclamo.investigaciones[0]);
  // Con un conflicto, reasignar es lo que toca; si no, es una excepción.
  const botones = [...BOTONES, ...(reclamo.requiere_gerencia ? [REASIGNAR] : [])].filter((boton) => puede.includes(boton.accion));
  const opciones = [...(reclamo.requiere_gerencia ? [] : [REASIGNAR]), ...POCO_USADAS]
    .filter((opcion) => puede.includes(opcion.accion))
    .map(({ texto, tipo }) => ({ texto, onClick: () => setVentana({ tipo }) }));
  // Un registro anulado nunca se investigó: no hay nada que mostrar.
  if (reclamo.estado === "anulado" && reclamo.involucrados.length === 0) return null;

  const resumen = investigacion && (
    <>{investigacion.estado === "concluida" ? `${investigacion.procede ? "Procede" : "No procede"} · Causa: ${investigacion.causa_label}` : investigacion.estado_label} · {investigacion.investigador_nombre}{!delCiclo && ` (ciclo ${investigacion.ciclo})`}</>
  );

  return (
    <>
      <Etapa reclamo={reclamo} etapa="investigacion" titulo="Investigación" resumen={resumen ?? "Sin iniciar"} abierta={reclamo.turno === undefined}>
        {investigacion && investigacion.estado !== "concluida" && !(reclamo.turno?.paso === "investigar" && investigacion.estado === "en_curso") && <p className="text-sm text-foreground">Investiga <strong className="font-semibold">{investigacion.investigador_nombre}</strong> · {investigacion.estado_label}</p>}
        {reclamo.requiere_gerencia && (
          <p role="status" className="flex gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-foreground">
            <ShieldAlert className="h-5 w-5 shrink-0" />
            <span>{investigacion ? `${investigacion.investigador_nombre} no puede seguir con esta investigación. ` : "Quien debería investigar tiene un conflicto de interés o no está disponible. "}Gerencia debe asumirla o designar a otra persona.</span>
          </p>
        )}
        {puede.includes("investigar") && investigacion
          ? <Formulario key={`${investigacion.investigador}-${investigacion.estado}`} reclamo={reclamo} investigacion={investigacion} onListo={onListo} />
          : investigacion?.estado === "concluida"
            ? <><ResultadoInvestigacion investigacion={investigacion} /><p className="text-xs text-muted-foreground">Investigó {investigacion.investigador_nombre}{!delCiclo && ` en el ciclo ${investigacion.ciclo}`}</p></>
            : !reclamo.requiere_gerencia && !reclamo.en_espera && <p className="text-sm text-muted-foreground">{investigacion ? "Todavía no hay una conclusión." : reclamo.estado === "anulado" ? "No se investigó." : "Falta elegir a quien averiguará qué pasó. Según el motivo, el sistema muestra quién puede hacerlo."}</p>}

        {reclamo.estado === "en_investigacion" && investigacion?.estado === "concluida" && !investigacion.procede && reclamo.decide_gerencia && !reclamo.requiere_gerencia && !puede.includes("no_procede") && (
          <p role="status" className="text-sm text-foreground">Falta que Gerencia lo termine, porque la ejecutiva a cargo está involucrada.</p>
        )}

        {(botones.length > 0 || opciones.length > 0) && (
          <div className="flex flex-wrap items-center gap-2">
            {botones.map((boton, indice) => (
              <button key={boton.tipo} type="button" onClick={() => setVentana({ tipo: boton.tipo })} className={indice === 0 && boton.tipo !== "observar" ? PRIMARIO : SECUNDARIO}>
                {boton.tipo === "reasignar" ? "Designar a otra persona" : boton.texto}
              </button>
            ))}
            <MasOpciones opciones={opciones} />
          </div>
        )}

        {reclamo.involucrados.length > 0 && (
          <div className="border-t border-border pt-4">
            <h3 className={ETIQUETA}>Personas involucradas (no pueden investigar)</h3>
              <ul className="space-y-2">
                {reclamo.involucrados.map((item) => (
                  <li key={item.usuario} className="flex items-start gap-2 text-sm">
                    <UserX className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <p className="min-w-0 flex-1 break-words"><strong className="font-semibold text-foreground">{item.nombre}</strong> <span className="text-muted-foreground">· {item.motivo}</span></p>
                    {item.id !== null && item.usuario !== usuario && puede.includes("retirar_involucrado") && (
                      <button type="button" aria-label={`Retirar a ${item.nombre}`} onClick={() => setVentana({ tipo: "retirar", involucrado: item })} className="text-xs font-medium text-muted-foreground hover:text-destructive hover:underline">Retirar</button>
                    )}
                  </li>
                ))}
              </ul>
          </div>
        )}
      </Etapa>

      {ventana && (
        <AccionInvestigacionModal
          {...ventana} reclamo={reclamo} usuario={usuario}
          onClose={() => setVentana(null)} onListo={(texto) => { setVentana(null); onListo(texto); }}
        />
      )}
    </>
  );
}

function Formulario({ reclamo, investigacion, onListo }: { reclamo: Reclamo; investigacion: Investigacion; onListo: (texto: string) => void }) {
  const guardarAvance = useGuardarAvance();
  const concluir = useAccionReclamo();
  const [causa, setCausa] = useState<CausaReclamo | "">(investigacion.causa);
  const [conclusion, setConclusion] = useState(investigacion.conclusion);
  const [procede, setProcede] = useState(investigacion.procede);
  const [errores, setErrores] = useState<ReturnType<typeof erroresDe>>({ general: "", campos: {} });
  const guardando = guardarAvance.isPending || concluir.isPending;
  const datos = { causa, conclusion: conclusion.trim(), procede };

  const enviar = async (final: boolean) => {
    setErrores({ general: "", campos: {} });
    try {
      if (final) await concluir.mutateAsync({ id: reclamo.id, ruta: "concluir-investigacion", datos });
      else await guardarAvance.mutateAsync({ id: reclamo.id, datos });
      onListo(final ? "Investigación concluida" : "Avance guardado");
    } catch (fallo) {
      setErrores(erroresDe(fallo));
    }
  };

  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void enviar(true); }}>
      {errores.general && <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive">{errores.general}</p>}
      {investigacion.estado === "observada" && <p className="text-sm text-foreground">Te la devolvieron con observaciones. Revisa el motivo en el historial, corrige y vuelve a concluir.</p>}
      <Campo id="investigacion-causa" etiqueta="¿Cuál fue la causa?" error={errores.campos.causa}>
        <Lista id="investigacion-causa" opciones={CAUSAS} valor={causa} onCambio={setCausa} vacia="Elige la causa" disabled={guardando} />
      </Campo>
      <Campo id="investigacion-conclusion" etiqueta="¿Qué encontraste?" error={errores.campos.conclusion}>
        <textarea id="investigacion-conclusion" rows={4} maxLength={5000} value={conclusion} onChange={(event) => setConclusion(event.target.value)} placeholder="Ej. El lote 12 se selló con baja temperatura" disabled={guardando} className={AREA} />
      </Campo>
      <fieldset disabled={guardando}>
        <legend className={ETIQUETA}>¿El reclamo procede?</legend>
        <div className="flex gap-6 text-sm text-foreground">
          {PROCEDE.map(({ valor, texto }) => (
            <label key={texto} className="inline-flex items-center gap-2"><input type="radio" name="investigacion-procede" checked={procede === valor} onChange={() => setProcede(valor)} />{texto}</label>
          ))}
        </div>
        {errores.campos.procede && <p role="alert" className="mt-1 text-xs font-medium text-destructive">{errores.campos.procede}</p>}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={guardando || !causa || !datos.conclusion || procede === null} className={`${PRIMARIO} disabled:opacity-50`}>Concluir investigación</button>
        <button type="button" onClick={() => void enviar(false)} disabled={guardando} className={SECUNDARIO}>Guardar avance</button>
      </div>
    </form>
  );
}
