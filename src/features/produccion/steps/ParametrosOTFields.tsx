import type { ReactNode } from "react";
import { TROQUELES } from "@/features/productos/productos.model";
import RodilloSelect, { useRodillosSugeridos, type ConsultaRodillos } from "@/features/productos/RodilloSelect";
import UbicacionArte, { type DistanciasArte } from "@/features/productos/UbicacionArte";
import Seccion from "@/components/ui/Seccion";
import type { DisenoPedido } from "@/features/comercial/comercial.types";
import DisenoCliente from "../components/DisenoCliente";
import FiguraFinalSelector from "../components/FiguraFinalSelector";
import { useEffect, useState } from "react";
import {
  ordenesTrabajoApi,
  type CatalogoDisolvente,
  type CatalogoPintura,
  type ParametrosExtrusionOT,
  type ParametrosFlexografiaOT,
  type ColorParametroFlexografiaOT,
  type ParametrosConfeccionOT,
} from "../ordenes-trabajo-api";

type Change<T> = (
  field: keyof T,
  value: string | number | boolean | string[] | ColorParametroFlexografiaOT[] | DistanciasArte | null
) => void;

function Field({
  label,
  value,
  onChange,
  type = "text",
  suffix,
  min,
  step,
  children,
}: {
  label: string;
  value: string | number | null | undefined;
  onChange?: (v: string) => void;
  type?: string;
  suffix?: string;
  min?: number;
  step?: number | "any";
  children?: ReactNode;
}) {
  return (
    <label className="block min-w-0 space-y-1.5 text-sm">
      <span className="font-medium">{label}</span>
      {children ?? (
        <span className="flex h-9 items-center rounded-md border border-slate-400 dark:border-border bg-background focus-within:border-primary">
          <input
            type={type}
            step={type === "number" ? step ?? "any" : undefined}
            min={type === "number" ? min : undefined}
            value={value ?? ""}
            onChange={(e) => onChange?.(e.target.value)}
            className="h-full min-w-0 flex-1 rounded-md bg-transparent px-3 outline-none"
          />
          {suffix && (
            <span className="px-3 text-xs text-muted-foreground">{suffix}</span>
          )}
        </span>
      )}
    </label>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
  placeholder = "Seleccionar",
  disabled = false,
}: {
  label: string;
  value: string | number | null | undefined;
  options: { value: string | number; label: string }[];
  onChange: (v: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <Field label={label} value={value}>
      <select
        value={value ?? ""}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-full rounded-md border border-slate-400 dark:border-border bg-background px-3 disabled:cursor-not-allowed disabled:opacity-70"
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

function ThreeColumnLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">{children}</div>
  );
}

function Column({ children }: { children: ReactNode }) {
  return <div className="min-w-0 space-y-3">{children}</div>;
}

/** Se imprimen en la línea «Obs.» de cada área de la hoja. */
function ObservacionesArea({ value, onChange }: { value?: string; onChange: (v: string) => void }) {
  return (
    <label className="block space-y-1.5 text-sm">
      <span className="font-medium">Observaciones del área</span>
      <textarea
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value)}
        rows={2}
        maxLength={200}
        placeholder="Sale en la hoja de la OT"
        className="w-full rounded-md border border-slate-400 dark:border-border bg-background p-3 outline-none focus:border-primary"
      />
    </label>
  );
}

type ModoFuelle = "ninguno" | "simetrico" | "asimetrico";

/** La medida llega como texto desde el servidor y como número mientras se edita. */
function leerMedida(medida: string | number | null | undefined): number | null {
  const texto = String(medida ?? "").trim();
  if (texto === "") return null;
  const numero = Number(texto);
  return Number.isFinite(numero) ? numero : null;
}

function determinarModoFuelle(
  izquierdo: string | null,
  derecho: string | null,
): ModoFuelle {
  const medidaIzquierda = leerMedida(izquierdo);
  const medidaDerecha = leerMedida(derecho);
  if (medidaIzquierda === null && medidaDerecha === null) return "ninguno";
  if (medidaIzquierda !== null && medidaDerecha !== null && medidaIzquierda === medidaDerecha) {
    return "simetrico";
  }
  return "asimetrico";
}

/**
 * Conserva los campos visibles mientras se escribe: al borrar una medida no desaparecen,
 * y dos fuelles que coinciden un momento no se juntan en uno solo.
 */
function useModoFuelle(izquierdo: string | null, derecho: string | null): ModoFuelle {
  const actual = determinarModoFuelle(izquierdo, derecho);
  const [visible, setVisible] = useState(actual);
  const siguiente =
    actual === "ninguno" || visible === "asimetrico" ? visible : actual;
  if (siguiente !== visible) setVisible(siguiente);
  return siguiente;
}

type EtapaPrevia = "extrusion" | "flexografia";
/** El rebobinado también puede ir entre la primera y la segunda cara impresa. */
type PreviaRebobinado = EtapaPrevia | "flexografia_cara_1";
const NOMBRE_ETAPA: Record<EtapaPrevia, string> = { extrusion: "Extrusión", flexografia: "Flexografía" };

/** «SI», «Sí»… Una OT antigua puede tener otro texto, que se conserva. */
const esSi = (texto?: string | null) => /^s[ií]$/i.test((texto ?? "").trim());

/** Las áreas del producto con el refilado y el rebobinado en su lugar. Es la misma regla que usa la hoja de la OT. */
function rutaConProcesos(value: ParametrosExtrusionOT, conFlexografia: boolean, conConfeccion: boolean) {
  const etapas: EtapaPrevia[] = conFlexografia ? ["extrusion", "flexografia"] : ["extrusion"];
  const lugar = (etapa: string) => (etapas.includes(etapa as EtapaPrevia) ? etapa : "extrusion");
  const refilado = esSi(value.refilado) && lugar(value.refilado_despues_de);
  const entreCaras = conFlexografia && value.rebobinado_despues_de === "flexografia_cara_1";
  const rebobinado = !entreCaras && value.rebobinado_despues_de && lugar(value.rebobinado_despues_de);
  return [
    ...etapas.flatMap((etapa) => [
      ...(entreCaras && etapa === "flexografia"
        ? [
          { nombre: "Flexografía, cara 1", proceso: false },
          { nombre: "Rebobinado", proceso: true },
          { nombre: "Flexografía, cara 2", proceso: false },
        ]
        : [{ nombre: NOMBRE_ETAPA[etapa], proceso: false }]),
      ...(refilado === etapa ? [{ nombre: "Refilado", proceso: true }] : []),
      ...(rebobinado === etapa ? [{ nombre: "Rebobinado", proceso: true }] : []),
    ]),
    ...(conConfeccion ? [{ nombre: "Confección", proceso: false }] : []),
  ];
}

/** Sí o No y, si va, después de qué área. Solo se elige: no se escribe. */
function ProcesoField({ nombre, lleva, despuesDe, conFlexografia, entreCaras = false, anterior, onChange }: {
  nombre: string;
  lleva: boolean;
  despuesDe: string;
  conFlexografia: boolean;
  /** Se puede hacer entre la primera y la segunda cara impresa. */
  entreCaras?: boolean;
  /** Texto de una OT antigua que no es sí ni no. */
  anterior?: string;
  onChange: (lleva: boolean, despuesDe: "" | PreviaRebobinado) => void;
}) {
  return (
    <div className={lleva && conFlexografia ? "grid grid-cols-[5.5rem_1fr] gap-2" : ""}>
      <Field label={nombre} value="">
        <select
          value={lleva ? "SI" : anterior || "NO"}
          onChange={(event) => onChange(event.target.value === "SI", event.target.value === "SI" ? "extrusion" : "")}
          className="h-9 w-full rounded-md border border-slate-400 dark:border-border bg-background px-3"
        >
          {anterior && <option value={anterior} disabled>{anterior} (histórico)</option>}
          <option value="NO">No</option>
          <option value="SI">Sí</option>
        </select>
      </Field>
      {lleva && conFlexografia && (
        <Field label="Después de" value="">
          <select
            aria-label={`${nombre} después de`}
            value={despuesDe || "extrusion"}
            onChange={(event) => onChange(true, event.target.value as PreviaRebobinado)}
            className="h-9 w-full rounded-md border border-slate-400 dark:border-border bg-background px-3"
          >
            <option value="extrusion">Extrusión</option>
            {entreCaras && <option value="flexografia_cara_1">Flexografía, cara 1</option>}
            <option value="flexografia">Flexografía</option>
          </select>
        </Field>
      )}
    </div>
  );
}

/** El refilado se elige en Extrusión y también junto a la figura final, donde además va el rebobinado. */
export function ProcesosOTFields({ value, onChange, conFlexografia, conRebobinado = false, dosCaras = false }: {
  conRebobinado?: boolean;
  /** El producto se imprime a dos caras. */
  dosCaras?: boolean;
  value: ParametrosExtrusionOT;
  onChange: Change<ParametrosExtrusionOT>;
  conFlexografia: boolean;
}) {
  return (
    <>
      <ProcesoField
        nombre="Refilado"
        lleva={esSi(value.refilado)}
        despuesDe={value.refilado_despues_de}
        conFlexografia={conFlexografia}
        anterior={esSi(value.refilado) || /^(no)?$/i.test((value.refilado ?? "").trim()) ? undefined : value.refilado}
        onChange={(lleva, despuesDe) => {
          onChange("refilado", lleva ? "SI" : "NO");
          onChange("refilado_despues_de", despuesDe);
        }}
      />
      {conRebobinado && (
        <ProcesoField
          nombre="Rebobinado"
          lleva={Boolean(value.rebobinado_despues_de)}
          despuesDe={value.rebobinado_despues_de}
          conFlexografia={conFlexografia}
          entreCaras={dosCaras || value.rebobinado_despues_de === "flexografia_cara_1"}
          onChange={(_, despuesDe) => onChange("rebobinado_despues_de", despuesDe)}
        />
      )}
    </>
  );
}

export function ExtrusionOTFields({
  value,
  onChange,
  esBobina = false,
  conFlexografia = false,
}: {
  value: ParametrosExtrusionOT;
  /** El producto lleva impresión: un proceso puede ir después de Flexografía. */
  conFlexografia?: boolean;
  /** La bobina es el producto final, no un paso previo de la bolsa. */
  esBobina?: boolean;
  onChange: Change<ParametrosExtrusionOT>;
}) {
  const text = (key: keyof ParametrosExtrusionOT, v: string) =>
    onChange(key, v);

  const num = (key: keyof ParametrosExtrusionOT, v: string) =>
    onChange(key, v === "" ? null : Number(v));

  // Guarda las medidas y recalcula el ancho plegado con todas ellas ya actualizadas.
  const cambiarMedidas = (
    cambios: Partial<Record<"ancho_desdoblado" | "fuelle_izquierdo" | "fuelle_derecho", string>>,
  ) => {
    for (const [campo, medida] of Object.entries(cambios)) {
      num(campo as keyof ParametrosExtrusionOT, medida);
      if (campo !== "ancho_desdoblado" && medida !== "") onChange("fuelle", true);
    }
    const medidas = { ...value, ...cambios };
    const desdoblado = leerMedida(medidas.ancho_desdoblado);
    if (desdoblado === null) return;
    onChange(
      "ancho_extrusion",
      Math.max(
        0,
        Number(
          (
            desdoblado -
            (leerMedida(medidas.fuelle_izquierdo) ?? 0) -
            (leerMedida(medidas.fuelle_derecho) ?? 0)
          ).toFixed(2),
        ),
      ),
    );
  };

  const sinMedidas = [
    value.fuelle_izquierdo,
    value.fuelle_derecho,
    value.fuelle_superior,
    value.fuelle_inferior,
  ].every((medida) => leerMedida(medida) === null);
  const modoFuelleLateral = useModoFuelle(
    value.fuelle_izquierdo,
    value.fuelle_derecho,
  );
  const modoFuelleSuperiorInferior = useModoFuelle(
    value.fuelle_superior,
    value.fuelle_inferior,
  );

  const cambiarFuelleLateralSimetrico = (v: string) =>
    cambiarMedidas({ fuelle_izquierdo: v, fuelle_derecho: v });

  const cambiarFuelleSuperiorInferiorSimetrico = (v: string) => {
    const medida = v === "" ? null : Number(v);
    onChange("fuelle_superior", medida);
    onChange("fuelle_inferior", medida);
    if (v !== "") onChange("fuelle", true);
  };

  return (
    <div className="space-y-4">
    <ThreeColumnLayout>
      {/* Columna 1: dimensiones y datos principales de extrusión */}
      <Column>
        <Field
          label="Ancho desdoblado"
          value={value.ancho_desdoblado}
          type="number"
          suffix="cm"
          onChange={(v) => cambiarMedidas({ ancho_desdoblado: v })}
        />
        <Field
          label="Espesor (micraje)"
          value={value.micraje}
          type="number"
          suffix="µm"
          onChange={(v) => num("micraje", v)}
        />
        <Field
          label={esBobina ? "Metros por rollo" : "Metros"}
          value={value.metros}
          type="number"
          suffix="m"
          onChange={(v) => num("metros", v)}
        />
        <Field
          label="Material"
          value={value.material}
          onChange={(v) => text("material", v)}
        />
      </Column>

      {/* Columna 2: tratamientos y procesos */}
      <Column>
        <SelectField
          label="Tratado"
          value={value.tratado}
          options={[
            ...(value.tratado &&
            !["1 CARA", "2 CARAS", "NO"].includes(value.tratado)
              ? [{ value: value.tratado, label: `${value.tratado} (histórico)` }]
              : []),
            { value: "1 CARA", label: "1 Cara" },
            { value: "2 CARAS", label: "2 Caras" },
            { value: "NO", label: "No" },
          ]}
          onChange={(v) => text("tratado", v)}
        />
        <Field
          label="Laminado"
          value={value.laminado}
          onChange={(v) => text("laminado", v)}
        />
        <ProcesosOTFields value={value} onChange={onChange} conFlexografia={conFlexografia} />
      </Column>

      {/* Columna 3: fuelles y ancho plegado */}
      <Column>
        {modoFuelleLateral === "simetrico" && (
          <Field
            label="Fuelle"
            value={value.fuelle_izquierdo}
            type="number"
            min={0}
            suffix="cm"
            onChange={cambiarFuelleLateralSimetrico}
          />
        )}
        {(modoFuelleLateral === "asimetrico" || (sinMedidas && value.fuelle && modoFuelleLateral === "ninguno")) && (
          <>
            <Field
              label="Fuelle 1 (izquierdo)"
              value={value.fuelle_izquierdo}
              type="number"
              min={0}
              suffix="cm"
              onChange={(v) => cambiarMedidas({ fuelle_izquierdo: v })}
            />
            <Field
              label="Fuelle 2 (derecho)"
              value={value.fuelle_derecho}
              type="number"
              min={0}
              suffix="cm"
              onChange={(v) => cambiarMedidas({ fuelle_derecho: v })}
            />
          </>
        )}
        {modoFuelleSuperiorInferior === "simetrico" && (
          <Field
            label="Fuelle superior/inferior"
            value={value.fuelle_superior}
            type="number"
            min={0}
            suffix="cm"
            onChange={cambiarFuelleSuperiorInferiorSimetrico}
          />
        )}
        {modoFuelleSuperiorInferior === "asimetrico" && (
          <>
            <Field
              label="Fuelle superior"
              value={value.fuelle_superior}
              type="number"
              min={0}
              suffix="cm"
              onChange={(v) => num("fuelle_superior", v)}
            />
            <Field
              label="Fuelle inferior"
              value={value.fuelle_inferior}
              type="number"
              min={0}
              suffix="cm"
              onChange={(v) => num("fuelle_inferior", v)}
            />
          </>
        )}
        {sinMedidas && (
          <SelectField
            label="¿Lleva fuelle?"
            value={
              value.fuelle === null ? "" : value.fuelle ? "true" : "false"
            }
            options={[
              { value: "true", label: "Sí" },
              { value: "false", label: "No" },
            ]}
            onChange={(v) =>
              onChange("fuelle", v === "" ? null : v === "true")
            }
          />
        )}
        <Field
          label="Medio"
          value={value.medio}
          onChange={(v) => text("medio", v)}
        />
        <Field
          label="Ancho plegado (ancho doblado)"
          value={value.ancho_extrusion}
          type="number"
          suffix="cm"
          onChange={(v) => num("ancho_extrusion", v)}
        />
      </Column>
    </ThreeColumnLayout>
    <p aria-label="Ruta de la orden" className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 text-sm text-blue-900 dark:border-border dark:bg-sidebar/40 dark:text-foreground">
      <span className="font-medium">Ruta:</span>
      {rutaConProcesos(value, conFlexografia, !esBobina).map(({ nombre, proceso }, indice) => (
        <span key={nombre} className="flex items-center gap-2">
          {indice > 0 && <span aria-hidden="true">→</span>}
          <span className={proceso ? "rounded-full border border-blue-300 px-2 font-semibold dark:border-border" : ""}>{nombre}</span>
        </span>
      ))}
    </p>
    <ObservacionesArea value={value.observaciones} onChange={(v) => text("observaciones", v)} />
    </div>
  );
}

/** «400 / 3.5» → lineatura 400 y BCM 3.5. Devuelve null si no se entiende. */
function leerAnilox(texto: string): { lpi: string; bcm: string } | null {
  const partes = texto.replace(/lpi|bcm/gi, "").replace(/,/g, ".").split("/").map((parte) => parte.trim());
  if (partes.length > 2 || partes.some((parte) => parte !== "" && !/^\d+(\.\d{1,2})?$/.test(parte))) return null;
  return { lpi: partes[0], bcm: partes[1] ?? "" };
}

/** La hoja lleva lineatura y BCM en una sola casilla; se guardan como dos números. */
function CampoAnilox({ numero, lpi, bcm, readOnly, className, onChange }: {
  numero: number;
  lpi: string | null;
  bcm: string | null;
  readOnly: boolean;
  className: string;
  onChange: (anilox: { lpi: string; bcm: string }) => void;
}) {
  const valor = (medida: string | null) => leerMedida(medida);
  const guardado = [valor(lpi) ?? "", valor(bcm) ?? ""];
  const [texto, setTexto] = useState(guardado[1] === "" ? String(guardado[0]) : guardado.join(" / "));
  const leido = leerAnilox(texto);
  const [previo, setPrevio] = useState(guardado.join("/"));
  // Si el dato cambió desde afuera (al recuperar un avance), se muestra el nuevo.
  if (previo !== guardado.join("/")) {
    setPrevio(guardado.join("/"));
    const igual = leido && valor(leido.lpi) === valor(lpi) && valor(leido.bcm) === valor(bcm);
    if (!igual && (leido || guardado.some((medida) => medida !== ""))) {
      setTexto(guardado[1] === "" ? String(guardado[0]) : guardado.join(" / "));
    }
  }
  return (
    <>
      <input
        aria-label={`Anilox lineatura y BCM color ${numero}`}
        aria-invalid={!leido}
        placeholder="400 / 3.5"
        readOnly={readOnly}
        value={texto}
        onChange={(event) => {
          setTexto(event.target.value);
          onChange(leerAnilox(event.target.value) ?? { lpi: "", bcm: "" });
        }}
        className={`${className} aria-[invalid=true]:border-destructive`}
      />
      {!leido && <span role="alert" className="mt-1 block text-xs text-destructive">No se guardará. Escribe lineatura / BCM, por ejemplo 400 / 3.5</span>}
    </>
  );
}

const SIN_MEDIDAS: ConsultaRodillos = {};

export function FlexografiaOTFields({
  value,
  onChange,
  carasImpresion,
  tipoImpresionProducto = "",
  tipoImpresionCaraB = "",
  medidas = SIN_MEDIDAS,
  rodilloOferta,
  readOnly = false,
  procesos,
  diseno,
}: {
  value: ParametrosFlexografiaOT;
  onChange: Change<ParametrosFlexografiaOT>;
  carasImpresion: "una_cara" | "dos_caras" | "";
  tipoImpresionProducto?: string;
  tipoImpresionCaraB?: string;
  /** Datos del producto para sugerir el rodillo. */
  medidas?: ConsultaRodillos;
  /** El que eligió la ejecutiva: se mantiene si el jefe no elige otro. */
  rodilloOferta?: { a: string; b: string };
  readOnly?: boolean;
  /** Refilado y rebobinado, encima de las figuras. */
  procesos?: ReactNode;
  /** El que confirmó el cliente; el nombre se puede completar o corregir. */
  diseno?: DisenoPedido | null;
}) {
  const [solventes, setSolventes] = useState<CatalogoDisolvente[]>([]);
  const { rodillos, error: errorRodillos } = useRodillosSugeridos({ ...medidas, tratamiento: value.tratamiento });
  const elegidoEnOferta = (codigo = "") => rodillos.find((rodillo) => rodillo.codigo === codigo);
  const rodilloCaraA = value.rodillo_cara_a ?? elegidoEnOferta(rodilloOferta?.a)?.id;
  const [catalogosSinCargar, setSinCargar] = useState<string[]>([]);
  const sinCargar = errorRodillos ? [...catalogosSinCargar, "Rodillo"] : catalogosSinCargar;
  const [pinturas, setPinturas] = useState<CatalogoPintura[]>([]);

  useEffect(() => {
    let active = true;

    // Cada lista por su cuenta: si falla una, las demás se pueden usar.
    const listas = [
      ["Solvente", ordenesTrabajoApi.obtenerDisolventes("solvente").then((datos) => active && setSolventes(datos))],
      ["Tipo de tinta", ordenesTrabajoApi.obtenerPinturas().then((datos) => active && setPinturas(datos))],
    ] as const;
    void Promise.allSettled(listas.map(([, carga]) => carga)).then((resultados) => {
      if (active) setSinCargar(listas.filter((_, indice) => resultados[indice].status === "rejected").map(([nombre]) => nombre));
    });

    return () => {
      active = false;
    };
  }, []);

  const txt = (key: keyof ParametrosFlexografiaOT, v: string) =>
    onChange(key, v);

  const num = (key: keyof ParametrosFlexografiaOT, v: string) =>
    onChange(key, v === "" ? null : Number(v));

  const solventSelect = (
    label: string,
    key: keyof ParametrosFlexografiaOT,
    selectedValue: number | null,
    items: CatalogoDisolvente[]
  ) => (
    <SelectField
      label={label}
      value={selectedValue}
      options={items.map((item) => ({
        value: item.id,
        label: `${item.codigo} · ${item.nombre}`,
      }))}
      onChange={(v) => onChange(key, v ? Number(v) : null)}
    />
  );

  const choiceGroup = (
    label: string,
    key: "tipo_tratado" | "tipo_trabajo" | "modalidad_impresion",
    options: { value: string; label: string }[],
  ) => (
    <fieldset className="min-w-0 space-y-2">
      <legend className="text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {options.map((option) => (
          <label key={option.value} className="inline-flex items-center gap-2 text-sm">
            <input
              type="radio"
              name={`flexografia-${key}`}
              value={option.value}
              checked={value[key] === option.value}
              onChange={() => txt(key, option.value)}
              className="h-4 w-4 accent-primary"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );

  const [caraActiva, setCaraActiva] = useState<"cara_a" | "cara_b">("cara_a");
  const caraTabla = carasImpresion === "dos_caras" ? caraActiva : "cara_a";
  const colorVacio = (numero: number): ColorParametroFlexografiaOT => ({
    cara: caraTabla,
    numero_color: numero,
    color: value.colores_impresion?.[numero - 1] ?? "",
    lpi: null,
    bcm: null,
    peso_inicial: null,
    peso_final: null,
    aplicacion: "",
    viscosidad: null,
  });
  const rowForColor = (numero: number): ColorParametroFlexografiaOT => {
    const stored = value.detalles_color?.find(
      (row) => row.cara === caraTabla && row.numero_color === numero,
    );
    if (stored) return stored;
    const legacy = caraTabla === "cara_a" && !value.detalles_color?.length;
    return legacy
      ? {
          ...colorVacio(numero),
          lpi: value.lpi,
          bcm: value.bcm,
          peso_inicial: value.peso_inicial,
          peso_final: value.peso_final,
          aplicacion: value.aplicacion_placa,
          viscosidad: value.viscosidad,
        }
      : colorVacio(numero);
  };
  const updateColorRow = (
    numero: number,
    cambios: Partial<Record<keyof ColorParametroFlexografiaOT, string>>,
  ) => {
    const numericos = new Set(["lpi", "bcm", "peso_inicial", "peso_final", "viscosidad"]);
    const nextRow = {
      ...rowForColor(numero),
      ...Object.fromEntries(Object.entries(cambios).map(([campo, texto]) =>
        [campo, numericos.has(campo) && texto === "" ? null : texto])),
    } as ColorParametroFlexografiaOT;
    const allRows = (value.detalles_color ?? []).filter(
      (row) => !(row.cara === caraTabla && row.numero_color === numero),
    );
    const rowsOnActiveFace = (value.detalles_color ?? []).filter((row) => row.cara === caraTabla);
    const seedRows = rowsOnActiveFace.length === 0 && caraTabla === "cara_a"
      ? Array.from({ length: 6 }, (_, index) => rowForColor(index + 1))
      : [];
    const preservedRows = seedRows.length
      ? [...(value.detalles_color ?? []).filter((row) => row.cara !== caraTabla), ...seedRows]
      : allRows;
    onChange("detalles_color", [...preservedRows.filter(
      (row) => !(row.cara === caraTabla && row.numero_color === numero),
    ), nextRow].sort(
      (a, b) => a.cara.localeCompare(b.cara) || a.numero_color - b.numero_color,
    ));
    const nombre = cambios.color;
    if (caraTabla === "cara_a" && nombre !== undefined) {
      const names = Array.from({ length: 6 }, (_, index) =>
        index + 1 === numero ? nombre.trim() : rowForColor(index + 1).color.trim(),
      ).filter(Boolean);
      onChange("colores_impresion", names);
    }
  };

  return (
    <div className="space-y-4">
      {sinCargar.length > 0 && (
        <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          No se pudieron cargar estas listas: {sinCargar.join(", ")}. Si al recargar sigue igual, pide al administrador permiso para ver esos catálogos.
        </p>
      )}
      <Seccion suave titulo="Diseño, rodillo y tinta">
        <div className="mb-3 flex flex-wrap items-center gap-x-8 gap-y-3 border-b border-border pb-3 text-sm sm:flex-nowrap">
          <div className="min-w-0 flex-1">
            <DisenoCliente
              diseno={diseno}
              nombres={(carasImpresion === "dos_caras" ? ["a", "b"] as const : ["a"] as const).map((cara) => {
                const oferta = diseno?.[`nombre_cara_${cara}`];
                return (
                  <label key={cara} className="block w-full sm:w-56">
                    <span className="font-medium">Diseño cara {cara.toUpperCase()}</span>
                    <input
                      value={value[`nombre_diseno_${cara}`] ?? oferta ?? ""}
                      onChange={(event) => onChange(`nombre_diseno_${cara}`, event.target.value)}
                      maxLength={150}
                      placeholder={oferta ? `En la oferta: ${oferta}` : "Nombre, ej.: Los Castores"}
                      className="h-9 w-full rounded-md border border-slate-400 bg-background px-3 outline-none focus:border-primary dark:border-border"
                    />
                  </label>
                );
              })}
            />
          </div>
          <dl className="flex shrink-0 gap-x-6">
            <div>
              <dt className="text-xs text-muted-foreground">Impresión</dt>
              <dd className="font-semibold">{carasImpresion === "una_cara" ? "1 cara" : carasImpresion === "dos_caras" ? "2 caras" : "Caras sin registrar"}</dd>
            </div>
            {tipoImpresionProducto && (
              <div>
                <dt className="text-xs text-muted-foreground">Tipo comercial</dt>
                <dd className="font-semibold">{tipoImpresionProducto === "corrida" ? "Corrida" : tipoImpresionProducto === "dimensionada" ? "Dimensionada" : tipoImpresionProducto}</dd>
              </div>
            )}
          </dl>
        </div>
        {/* Todos en la misma fila: las etiquetas y las casillas quedan a la misma altura. */}
        <div className={`grid items-start gap-3 sm:grid-cols-2 ${carasImpresion === "dos_caras" ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
          <RodilloSelect
            etiqueta="Rodillo cara A" por="id" rodillos={rodillos} valor={rodilloCaraA}
            ayuda={rodilloOferta?.a ? `En la oferta: ${rodilloOferta.a}` : "Busca por número"}
            claseEtiqueta="block text-sm font-medium" claseCampo="h-9 w-full rounded-md border border-slate-400 dark:border-border bg-background px-3 text-sm"
            quitable={Boolean(value.rodillo_cara_a)} onCambio={(rodillo) => onChange("rodillo_cara_a", rodillo?.id ?? null)}
          />
          {carasImpresion === "dos_caras" && (
            <RodilloSelect
              etiqueta="Rodillo cara B" por="id" rodillos={rodillos} valor={value.rodillo_cara_b ?? elegidoEnOferta(rodilloOferta?.b)?.id}
              ayuda={rodilloOferta?.b ? `En la oferta: ${rodilloOferta.b}` : "Busca por número"} maquina={rodillos.find((rodillo) => rodillo.id === rodilloCaraA)?.maquina}
              claseEtiqueta="block text-sm font-medium" claseCampo="h-9 w-full rounded-md border border-slate-400 dark:border-border bg-background px-3 text-sm"
              quitable={Boolean(value.rodillo_cara_b)} onCambio={(rodillo) => onChange("rodillo_cara_b", rodillo?.id ?? null)}
            />
          )}
          <SelectField
            label="Tipo de tinta"
            value={value.pintura}
            options={pinturas.map((pintura) => ({ value: pintura.id, label: `${pintura.codigo} · ${pintura.nombre}` }))}
            onChange={(v) => onChange("pintura", v ? Number(v) : null)}
          />
          <Field label="Metros/min" value={value.metros_min} type="number" min={0} step="any" onChange={(v) => num("metros_min", v)} />
          {solventSelect("Solvente", "solvente", value.solvente, solventes)}
        </div>
        <div className="mt-3 grid gap-3 border-t border-border pt-3 md:grid-cols-3">
          {choiceGroup("Tratado", "tipo_tratado", [
            { value: "interno", label: "Interno" }, { value: "externo", label: "Externo" }, { value: "ambas", label: "Ambas" },
          ])}
          {choiceGroup("Trabajo", "tipo_trabajo", [
            { value: "nuevo", label: "Nuevo" }, { value: "repeticion", label: "Repetición" }, { value: "con_cambios", label: "Con cambios" },
          ])}
          {choiceGroup("Tipo de impresión", "modalidad_impresion", [
            { value: "superficie", label: "Superficie" }, { value: "laminacion", label: "Laminación" },
          ])}
        </div>
      </Seccion>
        {([["a", tipoImpresionProducto], ["b", carasImpresion === "dos_caras" ? tipoImpresionCaraB : ""]] as const).map(([cara, tipo]) => tipo === "dimensionada" && (
          <Seccion key={cara} suave titulo={`Ubicación del arte · cara ${cara.toUpperCase()}`}>
            <UbicacionArte
              etiqueta="¿Dónde va el arte?" claseEtiqueta="mb-1.5 block text-sm font-medium"
              valor={value[`distancias_arte_cara_${cara}`]} ancho={medidas.ancho_doblado || medidas.ancho_desdoblado}
              largo={medidas.largo_doblado || medidas.largo_desdoblado}
              onCambio={(distancias) => onChange(`distancias_arte_cara_${cara}`, distancias)}
            />
          </Seccion>
        ))}

      <section className="overflow-x-auto rounded-xl border border-slate-300 shadow-sm dark:border-border">
        {carasImpresion === "dos_caras" && (
          <div className="flex gap-2 border-b border-border p-3">
            {(["cara_a", "cara_b"] as const).map((cara) => (
              <button
                key={cara}
                type="button"
                onClick={() => setCaraActiva(cara)}
                className={`rounded-md px-3 py-2 text-sm ${caraActiva === cara ? "bg-primary text-primary-foreground" : "border border-border hover:bg-muted"}`}
                aria-pressed={caraActiva === cara}
              >
                {cara === "cara_a" ? "Cara A" : "Cara B"}
              </button>
            ))}
          </div>
        )}
        <table className="w-full min-w-[900px] border-collapse text-sm">
          <thead className="bg-blue-100/70 text-left text-sidebar dark:bg-sidebar/40 dark:text-foreground">
            <tr>
              {["COLOR", "ANILOX LINEATURA Y BCM", "PESO INICIAL", "PESO FINAL", "APLICACIÓN", "VISCOSIDAD"].map((heading) => (
                <th key={heading} className="border-b border-border px-3 py-2 font-semibold">{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 6 }, (_, index) => {
              const numero = index + 1;
              const row = rowForColor(numero);
              const inputClass = "h-9 w-full min-w-0 rounded-md border border-slate-400 dark:border-border bg-background px-2 read-only:bg-muted/50";
              const numberInput = (field: "peso_inicial" | "peso_final" | "viscosidad", label: string) => (
                <input aria-label={`${label} color ${numero}`} type="number" step="any" min={0} readOnly={readOnly} value={row[field] ?? ""} onChange={(e) => updateColorRow(numero, { [field]: e.target.value })} className={inputClass} />
              );
              return <tr key={numero}>
                <td className="border-b border-r border-border p-2">
                  <div className="flex items-center gap-2"><span className="font-semibold">{numero}</span><input aria-label={`Nombre color ${numero}`} readOnly={readOnly} value={row.color} onChange={(e) => updateColorRow(numero, { color: e.target.value })} className={inputClass} /></div>
                </td>
                <td className="border-b border-r border-border p-2"><CampoAnilox key={caraTabla} numero={numero} lpi={row.lpi} bcm={row.bcm} readOnly={readOnly} className={inputClass} onChange={(anilox) => updateColorRow(numero, anilox)} /></td>
                <td className="border-b border-r border-border p-2">{numberInput("peso_inicial", "Peso inicial")}</td>
                <td className="border-b border-r border-border p-2">{numberInput("peso_final", "Peso final")}</td>
                <td className="border-b border-r border-border p-2"><input aria-label={`Aplicación color ${numero}`} readOnly={readOnly} value={row.aplicacion} onChange={(e) => updateColorRow(numero, { aplicacion: e.target.value })} className={inputClass} /></td>
                <td className="border-b border-border p-2">{numberInput("viscosidad", "Viscosidad")}</td>
              </tr>;
            })}
          </tbody>
        </table>
      </section>

      <FiguraFinalSelector value={value.figura_final ?? null} onChange={(figura) => onChange("figura_final", figura)}>
        {procesos && <div className="mb-3 grid gap-3 border-b border-border pb-3 sm:grid-cols-2">{procesos}</div>}
      </FiguraFinalSelector>
      <ObservacionesArea value={value.observaciones} onChange={(v) => txt("observaciones", v)} />
    </div>
  );
}

const TIPOS_BOLSA = [
  ...TROQUELES.slice(0, 2),
  { value: "rinonera", label: "Riñonera" },
  ...TROQUELES.slice(2),
];
const SELLOS = [
  { value: "lateral", label: "Lateral" },
  { value: "fondo", label: "Fondo" },
  { value: "ninguno", label: "Ninguno" },
];

/** Un valor escrito a mano antes de tener la lista se conserva. */
const conHistorico = (opciones: { value: string; label: string }[], actual: string) =>
  !actual || opciones.some((opcion) => opcion.value === actual)
    ? opciones
    : [{ value: actual, label: `${actual} (anterior)` }, ...opciones];

export function ConfeccionOTFields({
  value,
  onChange,
}: {
  value: ParametrosConfeccionOT;
  onChange: Change<ParametrosConfeccionOT>;
}) {
  const txt = (key: keyof ParametrosConfeccionOT, v: string) =>
    onChange(key, v);

  const num = (key: keyof ParametrosConfeccionOT, v: string) =>
    onChange(key, v === "" ? null : Number(v));

  return (
    <div className="space-y-4">
    <ThreeColumnLayout>
      <Column>
        <SelectField
          label="Tipo"
          value={value.tipo_troquel}
          options={conHistorico(TIPOS_BOLSA, value.tipo_troquel)}
          onChange={(v) => txt("tipo_troquel", v)}
        />
        <SelectField
          label="Sello"
          value={value.tipo_sello}
          options={conHistorico(SELLOS, value.tipo_sello)}
          onChange={(v) => txt("tipo_sello", v)}
        />
      </Column>
      <Column>
        <Field
          label="Ancho desdoblado"
          value={value.ancho_confeccion}
          type="number"
          suffix="cm"
          onChange={(v) => num("ancho_confeccion", v)}
        />
        <Field
          label="Largo desdoblado"
          value={value.largo_confeccion}
          type="number"
          suffix="cm"
          onChange={(v) => num("largo_confeccion", v)}
        />
      </Column>
      <Column>
        <Field
          label="Asa (agarrador)"
          value={value.asa}
          type="number"
          min={0}
          step={1}
          onChange={(v) => num("asa", v)}
        />
        <Field
          label="N.º de troquel"
          value={value.numero_troquel}
          onChange={(v) => txt("numero_troquel", v)}
        />
      </Column>
    </ThreeColumnLayout>
    <ObservacionesArea value={value.observaciones} onChange={(v) => txt("observaciones", v)} />
    </div>
  );
}
