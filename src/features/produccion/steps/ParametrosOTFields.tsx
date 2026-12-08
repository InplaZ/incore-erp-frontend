import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import {
  ordenesTrabajoApi,
  type CatalogoTesa,
  type CatalogoDisolvente,
  type CatalogoRodilloFlexografia,
  type CatalogoRodilloExtrusion,
  type CatalogoDiseno,
  type CatalogoPintura,
  type ParametrosExtrusionOT,
  type ParametrosFlexografiaOT,
  type ParametrosConfeccionOT,
} from "../ordenes-trabajo-api";

type Change<T> = (
  field: keyof T,
  value: string | number | boolean | string[] | null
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
        <span className="flex h-10 items-center rounded-md border border-border bg-background focus-within:border-primary">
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
        className="h-10 w-full rounded-md border border-border bg-background px-3 disabled:cursor-not-allowed disabled:opacity-70"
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

function TwoColumnLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">{children}</div>
  );
}

function Column({ children }: { children: ReactNode }) {
  return <div className="min-w-0 space-y-3">{children}</div>;
}

type ModoFuelle = "ninguno" | "simetrico" | "asimetrico";

function determinarModoFuelle(
  izquierdo: string | null,
  derecho: string | null,
): ModoFuelle {
  const leerMedida = (medida: string | null): number | null => {
    if (medida === null || medida.trim() === "") return null;
    const numero = Number(medida);
    return Number.isFinite(numero) ? numero : null;
  };
  const medidaIzquierda = leerMedida(izquierdo);
  const medidaDerecha = leerMedida(derecho);
  if (medidaIzquierda === null && medidaDerecha === null) return "ninguno";
  if (medidaIzquierda !== null && medidaDerecha !== null && medidaIzquierda === medidaDerecha) {
    return "simetrico";
  }
  return "asimetrico";
}

export function ExtrusionOTFields({
  value,
  onChange,
}: {
  value: ParametrosExtrusionOT;
  onChange: Change<ParametrosExtrusionOT>;
}) {
  const [rodillos, setRodillos] = useState<CatalogoRodilloExtrusion[]>([]);

  useEffect(() => {
    let active = true;

    ordenesTrabajoApi
      .obtenerRodillosExtrusion()
      .then((items) => {
        if (active) {
          setRodillos(
            items.filter((rodillo) => rodillo.estado.toLowerCase() !== "inactivo")
          );
        }
      })
      .catch(() => setRodillos([]));

    return () => {
      active = false;
    };
  }, []);

  const text = (key: keyof ParametrosExtrusionOT, v: string) =>
    onChange(key, v);

  const num = (key: keyof ParametrosExtrusionOT, v: string) =>
    onChange(key, v === "" ? null : Number(v));

  const widthChange = (key: keyof ParametrosExtrusionOT, v: string) => {
    const n = v === "" ? null : Number(v);
    onChange(key, n);
    if (
      (key === "fuelle_izquierdo" || key === "fuelle_derecho") &&
      v !== ""
    ) {
      onChange("fuelle", true);
    }

    const desdoblado =
      key === "ancho_desdoblado" ? n : Number(value.ancho_desdoblado);
    const izquierdo =
      key === "fuelle_izquierdo" ? n : Number(value.fuelle_izquierdo);
    const derecho =
      key === "fuelle_derecho" ? n : Number(value.fuelle_derecho);

    if (
      desdoblado !== null &&
      Number.isFinite(desdoblado) &&
      Number.isFinite(izquierdo) &&
      Number.isFinite(derecho)
    ) {
      onChange(
        "ancho_extrusion",
        Math.max(0, desdoblado - (izquierdo || 0) - (derecho || 0))
      );
    }
  };

  const modoFuelleLateral = determinarModoFuelle(
    value.fuelle_izquierdo,
    value.fuelle_derecho,
  );
  const modoFuelleSuperiorInferior = determinarModoFuelle(
    value.fuelle_superior,
    value.fuelle_inferior,
  );

  const cambiarFuelleLateralSimetrico = (v: string) => {
    widthChange("fuelle_izquierdo", v);
    widthChange("fuelle_derecho", v);
    if (v !== "") onChange("fuelle", true);
  };

  const cambiarFuelleSuperiorInferiorSimetrico = (v: string) => {
    const medida = v === "" ? null : Number(v);
    onChange("fuelle_superior", medida);
    onChange("fuelle_inferior", medida);
    if (v !== "") onChange("fuelle", true);
  };

  return (
    <ThreeColumnLayout>
      {/* Columna 1: dimensiones y datos principales de extrusión */}
      <Column>
        <Field
          label="Ancho desdoblado"
          value={value.ancho_desdoblado}
          type="number"
          suffix="cm"
          onChange={(v) => widthChange("ancho_desdoblado", v)}
        />
        <Field
          label="Espesor (micraje)"
          value={value.micraje}
          type="number"
          suffix="µm"
          onChange={(v) => num("micraje", v)}
        />
        <Field
          label="Metros"
          value={value.metros}
          type="number"
          suffix="m"
          onChange={(v) => num("metros", v)}
        />
        <SelectField
          label="Rodillo"
          value={value.rodillo}
          options={rodillos.map((rodillo) => ({
            value: rodillo.id,
            label: `${rodillo.codigo} · ${rodillo.identificacion}${
              rodillo.medida ? ` · ${rodillo.medida} ${rodillo.unidad}` : ""
            }`,
          }))}
          onChange={(v) => onChange("rodillo", v ? Number(v) : null)}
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
          disabled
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
          label="Refilado"
          value={value.refilado}
          onChange={(v) => text("refilado", v)}
        />
        <Field
          label="Laminado"
          value={value.laminado}
          onChange={(v) => text("laminado", v)}
        />
        <Field
          label="Medio"
          value={value.medio}
          onChange={(v) => text("medio", v)}
        />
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
        {modoFuelleLateral === "asimetrico" && (
          <>
            <Field
              label="Fuelle 1 (izquierdo)"
              value={value.fuelle_izquierdo}
              type="number"
              min={0}
              suffix="cm"
              onChange={(v) => widthChange("fuelle_izquierdo", v)}
            />
            <Field
              label="Fuelle 2 (derecho)"
              value={value.fuelle_derecho}
              type="number"
              min={0}
              suffix="cm"
              onChange={(v) => widthChange("fuelle_derecho", v)}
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
        {modoFuelleLateral === "ninguno" && modoFuelleSuperiorInferior === "ninguno" && (
          <SelectField
            label="Fuelle"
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
          label="Ancho plegado (ancho doblado)"
          value={value.ancho_extrusion}
          type="number"
          suffix="cm"
          onChange={(v) => num("ancho_extrusion", v)}
        />
      </Column>
    </ThreeColumnLayout>
  );
}

export function FlexografiaOTFields({
  value,
  onChange,
  carasImpresion,
}: {
  value: ParametrosFlexografiaOT;
  onChange: Change<ParametrosFlexografiaOT>;
  carasImpresion: "una_cara" | "dos_caras" | "";
}) {
  const [tesas, setTesas] = useState<CatalogoTesa[]>([]);
  const [alcohol, setAlcohol] = useState<CatalogoDisolvente[]>([]);
  const [solventes, setSolventes] = useState<CatalogoDisolvente[]>([]);
  const [acetatos, setAcetatos] = useState<CatalogoDisolvente[]>([]);
  const [rodillos, setRodillos] = useState<CatalogoRodilloFlexografia[]>([]);
  const [disenos, setDisenos] = useState<CatalogoDiseno[]>([]);
  const [pinturas, setPinturas] = useState<CatalogoPintura[]>([]);

  useEffect(() => {
    let active = true;

    Promise.all([
      ordenesTrabajoApi.obtenerTesas(),
      ordenesTrabajoApi.obtenerDisolventes("alcohol"),
      ordenesTrabajoApi.obtenerDisolventes("solvente"),
      ordenesTrabajoApi.obtenerDisolventes("acetato"),
      ordenesTrabajoApi.obtenerRodillosFlexografia(),
      ordenesTrabajoApi.obtenerDisenos(),
      ordenesTrabajoApi.obtenerPinturas(),
    ])
      .then(([t, a, s, c, r, d, p]) => {
        if (active) {
          setTesas(t);
          setAlcohol(a);
          setSolventes(s);
          setAcetatos(c);
          setRodillos(r);
          setDisenos(d);
          setPinturas(p);
        }
      })
      .catch(() => {});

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

  return (
    <div className="space-y-4">
      <ThreeColumnLayout>
        {/* Columna 1: arte y colores */}
        <Column>
          <SelectField
            label="Arte A"
            value={value.arte_a}
            options={disenos.map((diseno) => ({
              value: diseno.id,
              label: `${diseno.nombre} · V${diseno.version}`,
            }))}
            onChange={(v) => onChange("arte_a", v ? Number(v) : null)}
          />
          {carasImpresion === "dos_caras" && (
            <SelectField
              label="Arte B"
              value={value.arte_b}
              options={disenos.map((diseno) => ({
                value: diseno.id,
                label: `${diseno.nombre} · V${diseno.version}`,
              }))}
              onChange={(v) => onChange("arte_b", v ? Number(v) : null)}
            />
          )}
          <Field
            label="Colores de impresión (separados por coma)"
            value={value.colores_impresion.join(", ")}
            onChange={(v) =>
              onChange(
                "colores_impresion",
                v
                  .split(",")
                  .map((color) => color.trim())
                  .filter(Boolean)
              )
            }
          />
          <Field
            label="Cantidad de colores"
            value={value.cantidad_colores}
            type="number"
            min={0}
            step={1}
            onChange={(v) =>
              onChange("cantidad_colores", Math.max(0, Math.trunc(Number(v) || 0)))
            }
          />
        </Column>

        {/* Columna 2: datos de impresión */}
        <Column>
          <Field
            label="Fecha"
            value={value.fecha}
            type="date"
            onChange={(v) => txt("fecha", v)}
          />
          <Field
            label="Tratamiento"
            value={value.tratamiento}
            onChange={(v) => txt("tratamiento", v)}
          />
          <SelectField
            label="Rodillo cara A"
            value={value.rodillo_cara_a}
            options={rodillos.map((rodillo) => ({
              value: rodillo.id,
              label: `${rodillo.codigo} · ${rodillo.identificacion}`,
            }))}
            onChange={(v) =>
              onChange("rodillo_cara_a", v ? Number(v) : null)
            }
          />
          {carasImpresion === "dos_caras" && (
            <SelectField
              label="Rodillo cara B"
              value={value.rodillo_cara_b}
              options={rodillos.map((rodillo) => ({
                value: rodillo.id,
                label: `${rodillo.codigo} · ${rodillo.identificacion}`,
              }))}
              onChange={(v) =>
                onChange("rodillo_cara_b", v ? Number(v) : null)
              }
            />
          )}
          <SelectField
            label="Tipo de tinta"
            value={value.pintura}
            options={pinturas.map((pintura) => ({
              value: pintura.id,
              label: `${pintura.codigo} · ${pintura.nombre}`,
            }))}
            onChange={(v) => onChange("pintura", v ? Number(v) : null)}
          />
          <Field
            label="Espesor cliché"
            value={value.espesor_cliche}
            type="number"
            onChange={(v) => num("espesor_cliche", v)}
          />
        </Column>

        {/* Columna 3: tesa y disolventes */}
        <Column>
          <Field
            label="Tesa (cm)"
            value={value.tesa}
            type="number"
            suffix="cm"
            onChange={(v) => txt("tesa", v)}
          />
          <SelectField
            label="Tesa (catálogo de referencia)"
            value={value.tesa_catalogo}
            options={tesas
              .filter((tesa) => tesa.activo)
              .map((tesa) => ({
                value: tesa.id,
                label: `${tesa.codigo} · ${tesa.nombre} · ${tesa.espesor} ${tesa.unidad_medida}`,
              }))}
            onChange={(v) =>
              onChange("tesa_catalogo", v ? Number(v) : null)
            }
          />
          <Field
            label="Espesor Tesa"
            value={value.espesor_tesa}
            type="number"
            suffix="cm"
            onChange={(v) => num("espesor_tesa", v)}
          />
          {solventSelect("Alcohol", "alcohol", value.alcohol, alcohol)}
          {solventSelect("Solvente", "solvente", value.solvente, solventes)}
          {solventSelect("Acetato", "acetato", value.acetato, acetatos)}
        </Column>
      </ThreeColumnLayout>

      {/* Parámetros adicionales debajo de las tres columnas */}
      <div className="border-t border-border pt-4">
        <h4 className="mb-3 text-sm font-semibold">Parámetros adicionales</h4>
        <ThreeColumnLayout>
          <Column>
            <Field
              label="PZ"
              value={value.pz}
              type="number"
              onChange={(v) => num("pz", v)}
            />
          </Column>
          <Column>
            <Field
              label="LPI"
              value={value.lpi}
              type="number"
              onChange={(v) => num("lpi", v)}
            />
          </Column>
          <Column>
            <Field
              label="BCM"
              value={value.bcm}
              type="number"
              onChange={(v) => num("bcm", v)}
            />
          </Column>
          <Column>
            <Field
              label="Aplicación placa"
              value={value.aplicacion_placa}
              onChange={(v) => txt("aplicacion_placa", v)}
            />
          </Column>
          <Column>
            <Field
              label="Viscosidad"
              value={value.viscosidad}
              type="number"
              onChange={(v) => num("viscosidad", v)}
            />
          </Column>
        </ThreeColumnLayout>
      </div>

      <label className="block space-y-1.5 text-sm">
        <span className="font-medium">Observaciones</span>
        <textarea
          rows={3}
          value={value.observaciones}
          onChange={(e) => txt("observaciones", e.target.value)}
          className="w-full rounded-md border border-border bg-background p-3"
        />
      </label>
    </div>
  );
}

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
    <TwoColumnLayout>
      {/* Columna 1: tipo de confección */}
      <Column>
        <Field
          label="Tipo (troquel)"
          value={value.tipo_troquel}
          onChange={(v) => txt("tipo_troquel", v)}
        />
        <Field
          label="Sello"
          value={value.tipo_sello}
          onChange={(v) => txt("tipo_sello", v)}
        />
      </Column>

      {/* Columna 2: medidas y troquel */}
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
        <Field
          label="Asa (número de troquel)"
          value={value.asa}
          type="number"
          onChange={(v) => num("asa", v)}
        />
        <Field
          label="Nro. troquel"
          value={value.numero_troquel}
          onChange={(v) => txt("numero_troquel", v)}
        />
      </Column>
    </TwoColumnLayout>
  );
}
