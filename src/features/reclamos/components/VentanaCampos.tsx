import { useState } from "react";

import VentanaActividad from "@/features/comercial/components/actividades/VentanaActividad";

import { erroresDe } from "../reclamos.model";
import type { Persona } from "../reclamos.types";
import { Campo, Lista } from "./controles";
import { AREA, CONTROL } from "./estilos";
import SelectorPersona from "./SelectorPersona";

export type Valores = Record<string, string>;
export interface DefinicionCampo {
  nombre: string;
  etiqueta: string;
  tipo: "texto" | "area" | "fecha" | "lista" | "persona";
  opcional?: boolean;
  ejemplo?: string;
  maximo?: number;
  opciones?: Record<string, string>;
  personas?: Persona[];
  cargando?: boolean;
  /** Límites de una fecha, AAAA-MM-DD. */
  desde?: string;
  hasta?: string;
  ayuda?: string;
}

/** Ventana con unos pocos campos: cada etapa del reclamo define los suyos. Se monta al abrirse. */
export default function VentanaCampos({ titulo, descripcion, guardar, campos: definir, iniciales = {}, onGuardar, onClose }: {
  titulo: string;
  descripcion?: string;
  guardar: string;
  /** Según lo elegido pueden cambiar los campos que se piden. */
  campos: (valores: Valores) => DefinicionCampo[];
  iniciales?: Valores;
  /** Recibe solo los campos visibles. Si falla, la ventana queda abierta con el error. */
  onGuardar: (valores: Valores) => Promise<unknown>;
  onClose: () => void;
}) {
  const [valores, setValores] = useState<Valores>(iniciales);
  const [guardando, setGuardando] = useState(false);
  const [errores, setErrores] = useState<ReturnType<typeof erroresDe>>({ general: "", campos: {} });
  const campos = definir(valores);
  const valorDe = (nombre: string) => valores[nombre] ?? "";
  const cambiar = (nombre: string, valor: string) => setValores((actuales) => ({ ...actuales, [nombre]: valor }));

  const enviar = async () => {
    setErrores({ general: "", campos: {} });
    setGuardando(true);
    try {
      await onGuardar(Object.fromEntries(campos.map(({ nombre }) => [nombre, valorDe(nombre).trim()])));
    } catch (error) {
      setErrores(erroresDe(error));
      setGuardando(false);
    }
  };

  return (
    <VentanaActividad
      titulo={titulo} descripcion={descripcion} guardar={guardar} guardando={guardando} error={errores.general}
      bloqueado={campos.some((campo) => !campo.opcional && !valorDe(campo.nombre).trim())} onClose={onClose} onSubmit={() => void enviar()}
    >
      {campos.map((campo) => {
        const id = `campo-${campo.nombre}`;
        const valor = valorDe(campo.nombre);
        const comunes = { id, value: valor, disabled: guardando, maxLength: campo.maximo, placeholder: campo.ejemplo };
        return (
          <Campo key={campo.nombre} id={id} etiqueta={campo.opcional ? `${campo.etiqueta} (opcional)` : campo.etiqueta} error={errores.campos[campo.nombre]}>
            {campo.tipo === "area" && <textarea {...comunes} rows={3} onChange={(event) => cambiar(campo.nombre, event.target.value)} className={AREA} />}
            {campo.tipo === "texto" && <input {...comunes} onChange={(event) => cambiar(campo.nombre, event.target.value)} className={CONTROL} />}
            {campo.tipo === "fecha" && <input id={id} type="date" value={valor} min={campo.desde} max={campo.hasta} disabled={guardando} onChange={(event) => cambiar(campo.nombre, event.target.value)} className={CONTROL} />}
            {campo.tipo === "lista" && <Lista id={id} opciones={campo.opciones ?? {}} valor={valor} onCambio={(nuevo) => cambiar(campo.nombre, nuevo)} vacia="Elige una opción" disabled={guardando} />}
            {campo.tipo === "persona" && <SelectorPersona id={id} personas={campo.personas ?? []} valor={valor ? Number(valor) : null} onCambio={(nuevo) => cambiar(campo.nombre, nuevo ? String(nuevo) : "")} vacia="Elige a una persona" cargando={campo.cargando} disabled={guardando} />}
            {campo.ayuda && <p className="mt-1 text-xs text-muted-foreground">{campo.ayuda}</p>}
          </Campo>
        );
      })}
    </VentanaActividad>
  );
}
