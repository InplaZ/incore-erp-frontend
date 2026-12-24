import { useState } from "react";

import type { AspectoVersion, DatosNuevaVersion, MotivoVersion } from "../../comercial.types";
import VentanaActividad from "../actividades/VentanaActividad";

const MOTIVOS: { valor: MotivoVersion; nombre: string; detalle: string }[] = [
  { valor: "cambio_cliente", nombre: "Lo pide el cliente", detalle: "Quiere otro color, cantidad, precio…" },
  { valor: "correccion", nombre: "Es una corrección nuestra", detalle: "Nos equivocamos en un dato" },
];
const ASPECTOS: { valor: AspectoVersion; nombre: string }[] = [
  { valor: "precio", nombre: "Precio" }, { valor: "cantidad", nombre: "Cantidad" }, { valor: "color", nombre: "Color o diseño" },
  { valor: "medidas", nombre: "Medidas" }, { valor: "plazo", nombre: "Plazo de entrega" }, { valor: "producto", nombre: "Producto" },
  { valor: "otro", nombre: "Otro" },
];

/** Por qué cambia una oferta que el cliente ya recibió. */
export default function NuevaVersionModal({ motivoInicial, oferta, guardando, error, onClose, onConfirmar }: {
  motivoInicial: MotivoVersion;
  oferta: string;
  guardando: boolean;
  error?: string;
  onClose: () => void;
  onConfirmar: (datos: DatosNuevaVersion) => void;
}) {
  const [motivo, setMotivo] = useState(motivoInicial);
  const [aspectos, setAspectos] = useState<AspectoVersion[]>([]);
  const [detalle, setDetalle] = useState("");
  const soloOtro = aspectos.length === 1 && aspectos[0] === "otro";
  const alternar = (valor: AspectoVersion) =>
    setAspectos((actuales) => (actuales.includes(valor) ? actuales.filter((item) => item !== valor) : [...actuales, valor]));

  return (
    <VentanaActividad
      titulo="Cambiar la oferta enviada" descripcion={oferta} guardar="Preparar y editar" guardando={guardando} error={error}
      bloqueado={aspectos.length === 0 || (soloOtro && !detalle.trim())}
      onClose={onClose} onSubmit={() => onConfirmar({ motivo, aspectos, detalle: detalle.trim() })}
    >
      <div role="group" aria-label="Por qué cambia" className="grid gap-2 sm:grid-cols-2">
        {MOTIVOS.map((item) => (
          <button
            key={item.valor} type="button" aria-pressed={motivo === item.valor} onClick={() => setMotivo(item.valor)}
            className={`rounded-lg border px-3 py-2.5 text-left ${motivo === item.valor ? "border-primary bg-primary/10 ring-1 ring-primary" : "border-border hover:bg-secondary"}`}
          >
            <span className="block text-sm font-semibold text-foreground">{item.nombre}</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">{item.detalle}</span>
          </button>
        ))}
      </div>
      <div>
        <p className="mb-1.5 text-sm font-medium text-foreground">¿Qué cambia?</p>
        <div role="group" aria-label="Qué cambia" className="flex flex-wrap gap-1.5">
          {ASPECTOS.map(({ valor, nombre }) => (
            <button
              key={valor} type="button" aria-pressed={aspectos.includes(valor)} onClick={() => alternar(valor)}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${aspectos.includes(valor)
                ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-secondary"}`}
            >{nombre}</button>
          ))}
        </div>
      </div>
      <div>
        <label htmlFor="version-detalle" className="mb-1 block text-sm font-medium text-foreground">Detalle {soloOtro ? "(obligatorio)" : "(opcional)"}</label>
        <textarea
          id="version-detalle" rows={2} value={detalle} disabled={guardando} onChange={(event) => setDetalle(event.target.value)}
          placeholder={motivo === "correccion" ? "Ej. El ancho era 1 cm menos" : "Ej. Prefiere azul y 3.000 unidades"}
          className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15"
        />
      </div>
      <p className="rounded-lg bg-secondary/60 px-3 py-2.5 text-sm text-foreground">Se abre una copia para editar. Lo que el cliente ya recibió se conserva en el historial.</p>
    </VentanaActividad>
  );
}
