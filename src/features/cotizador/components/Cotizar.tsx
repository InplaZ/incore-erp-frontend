import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useCuentasComerciales, useFormalizarCotizacionDesdeWizard } from "@/features/comercial/comercial.hooks";
import NuevaOfertaModal from "@/features/comercial/components/ofertas/NuevaOfertaModal";
import { porcentajeDeMonto } from "@/features/comercial/utils/descuento";
import { dinero, numero } from "@/features/comercial/utils/peso";
import { calcularPrecioKg } from "@/features/comercial/utils/precioCotizador";
import { useProductosCategorias } from "@/features/productos/productos.hooks";
import { cn } from "@/utils";

import {
  armarOferta, calcularTotal, coloresDe, DATOS_VACIOS, descuentoMalEscrito, dictaminar, especificar, explicaMargen, filaMaterial, FONDO, leerCantidad, leerNumero,
  margenInicial, materialesConPrecio, medir, NOMBRE_MATERIAL, tienePeso, TITULO, TROQUELES, TROQUELES_SIN_OFERTA, unidadDe,
  type Campo, type DatosCotizar, type EstadoResultado,
} from "../cotizar.model";
import { useMargenesComerciales, useMaterialesCotizador, useParametrosCotizador, useTarifasImpresion } from "../cotizador.hooks";
import type { MargenComercial, MaterialCotizador, ParametroCotizador, TarifaImpresion, TipoMaterialCotizador } from "../cotizador.types";
import { useEvaluacion } from "../useEvaluacion";
import CambiarPrecioModal, { type PrecioEditable } from "./CambiarPrecioModal";
import { CampoLista, CampoNumero, Opciones, Plegable } from "./campos";
import ResultadoCotizacion, { type LineaCosto } from "./ResultadoCotizacion";

const CAPAS = [["monocapa", "Monocapa"], ["bicapa", "Bicapa"], ["tricapa", "Tricapa"]] as const;
const SELLOS = [["fondo", "Fondo"], ["lateral", "Lateral"]] as const;
const CARAS = [[0, "Sin impresión"], [1, "Una cara"], [2, "Dos caras"]] as const;
const COLORES = [[1, "1"], [2, "2"], [3, "3"], [4, "4"], [5, "5 o más"]] as const;
const TRATAMIENTOS: ReadonlyArray<readonly [string, string]> = [["solido", "Sólido"], ["degradado", "Degradado"], ["trameado", "Trameado"]];
const SIN_FILAS: never[] = [];

type Propios = Partial<Record<"mano_obra" | "costos_indirectos", string>>;
const categoriaTarifa = (colores: number) => (colores <= 2 ? "1" : colores === 3 ? "3" : colores === 4 ? "4" : "FULL");
const enLista = (partes: string[]) => (partes.length > 1 ? `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}` : partes[0]);
const etiquetaDe = (opciones: ReadonlyArray<readonly [string, string]>, valor: string) => (opciones.find(([v]) => v === valor)?.[1] ?? valor).toLowerCase();

/** Los colores de una cara. */
function Cara({ titulo, colores, exacto, falta, onColores, onExacto }: {
  titulo: string; colores: number; exacto: string; falta: boolean; onColores: (colores: number) => void; onExacto: (exacto: string) => void;
}) {
  const nombre = titulo === "Colores" ? titulo : `Colores de la ${titulo.replace("Cara", "cara")}`;
  return (
    <div className={cn("space-y-3 rounded-lg border p-3", falta ? "border-amber-500" : "border-border")}>
      <Opciones etiqueta={nombre} valor={colores} opciones={COLORES as ReadonlyArray<readonly [number, string]>} onCambio={onColores} />
      {colores === 5 && <div className="max-w-48"><CampoNumero etiqueta="¿Cuántos exactamente?" valor={exacto} falta={falta} onCambio={onExacto} /></div>}
    </div>
  );
}

/** Se escribe la medida y, al momento, dice si se puede fabricar y cuánto cuesta. No guarda nada hasta crear la oferta. */
export default function Cotizar() {
  const navigate = useNavigate();
  const [datos, setDatos] = useState<DatosCotizar>(DATOS_VACIOS);
  const [propios, setPropios] = useState<Propios>({});
  const [detalles, setDetalles] = useState(false);
  const [editando, setEditando] = useState<PrecioEditable | null>(null);
  const [cliente, setCliente] = useState<{ abierto: boolean; cuentaId: number | null; contactoId: number | null }>({ abierto: false, cuentaId: null, contactoId: null });
  const [aviso, setAviso] = useState("");
  const [revision, setRevision] = useState<{ enlace: string; numero: string } | null>(null);
  const creando = useRef(false);
  const resultado = useRef<HTMLDivElement>(null);
  const primerCampo = useRef<HTMLDivElement>(null);

  const materialesQuery = useMaterialesCotizador();
  const tarifasQuery = useTarifasImpresion();
  const margenesQuery = useMargenesComerciales();
  const parametrosQuery = useParametrosCotizador();
  const materiales = materialesQuery.data ?? (SIN_FILAS as MaterialCotizador[]);
  const tarifas = tarifasQuery.data ?? (SIN_FILAS as TarifaImpresion[]);
  const parametros = parametrosQuery.data ?? (SIN_FILAS as ParametroCotizador[]);
  const margenes = (margenesQuery.data ?? (SIN_FILAS as MargenComercial[])).filter((m) => m.activo);
  const tablas = [materialesQuery, tarifasQuery, margenesQuery, parametrosQuery];
  const { data: categorias = [] } = useProductosCategorias();
  const { data: cuentas = [] } = useCuentasComerciales();
  const formalizar = useFormalizarCotizacionDesdeWizard();

  // Nada cambiado aquí deja a la vista un resultado de otra medida o de otro cliente.
  const cambiar = (cambios: Partial<DatosCotizar>) => {
    setDatos((actual) => ({ ...actual, ...cambios }));
    setAviso("");
    setRevision(null);
  };

  const bolsa = datos.tipo === "bolsa";
  const fila = filaMaterial(materiales, datos.material, datos.color);
  const medidas = medir(datos, fila);
  const producto = especificar(datos, medidas, fila);
  const faltan = (campo: Campo) => medidas.falta.some((f) => f.campo === campo);
  const completo = medidas.falta.length === 0 && !medidas.fuelleGrande;
  const evaluacion = useEvaluacion(producto, { cantidad: medidas.cantidad, unidad: unidadDe(datos) }, completo);
  const veredicto = useMemo(() => (evaluacion.viabilidad ? dictaminar(evaluacion.viabilidad) : null), [evaluacion.viabilidad]);

  // ── Precio ──
  const margen = margenes.find((m) => String(m.id) === datos.margenId) ?? margenInicial(margenes);
  const calculado = calcularPrecioKg(producto.especificacion, {
    cotizador_margen_id: margen ? String(margen.id) : "", cotizador_factura: datos.factura,
    cotizador_mano_obra_kg: propios.mano_obra, cotizador_costos_indirectos_kg: propios.costos_indirectos,
  }, { materiales, tarifas, margenes, parametros });
  const parametro = (codigo: string) => parametros.find((p) => p.codigo === codigo);
  const factor = parametro("factor_factura");
  const kilos = Number(evaluacion.peso?.peso_total_kg ?? 0);
  const pesoUnitario = Number(evaluacion.peso?.peso_unitario_kg ?? 0);
  const desglose = calculado.desglose ? { ...calculado.desglose, precio: Number(calculado.precio) } : null;
  const precio = desglose && kilos > 0 ? calcularTotal(kilos, pesoUnitario, desglose, Number(factor?.valor ?? 1), datos.descuento) : null;
  const sinPrecio = calculado.motivo === "tarifa" ? "Falta la tarifa de impresión para esa cantidad de colores. Cárgala en «Precios y costos»."
    : calculado.motivo === "margen" ? "Falta un tipo de cliente activo. Cárgalo en «Precios y costos»."
      : calculado.motivo === "material" ? "Falta el precio de ese material. Cárgalo en «Precios y costos»."
        : evaluacion.peso && !kilos ? "Con esas medidas y esa cantidad el peso sale en cero. Revisa los datos." : "";

  const estado: EstadoResultado = revision ? "en_revision"
    : tablas.some((t) => t.isError) || evaluacion.error ? "error"
      : tablas.some((t) => t.isLoading) ? "calculando"
        : medidas.falta.length ? "falta"
          : medidas.fuelleGrande ? "fuelle"
            : evaluacion.calculando || !veredicto ? "calculando" : veredicto.estado;
  const texto = estado === "en_revision" ? `Se creó la oferta ${revision?.numero} en borrador y el Jefe de Producción ya la tiene en Revisión técnica.`
    : estado === "error" ? "No hubo respuesta del sistema. Lo que escribiste sigue aquí."
      : estado === "falta" ? `Escribe ${enLista(medidas.falta.map((f) => f.texto))}.`
        : estado === "fuelle" ? "El fuelle es más grande que la bolsa. Corrige la medida."
          : estado === "calculando" ? "" : veredicto?.texto ?? "";

  // ── De dónde sale cada costo, con su «Cambiar» ──
  const lineaParametro = (codigo: "mano_obra" | "costos_indirectos", valor: number): LineaCosto[] => {
    const p = parametro(codigo);
    if (!p) return [];
    return [{
      texto: p.nombre, valor, general: propios[codigo] !== undefined ? p.valor : undefined,
      editable: { tipo: "parametro", id: p.id, nombre: p.nombre, valor: p.valor, propuesto: propios[codigo], soloAqui: p.editable_en_calculo ? codigo : undefined },
    }];
  };
  const lineaTarifa = (colores: number, cara: string): LineaCosto[] => {
    const tarifa = tarifas.find((t) => t.activo && t.categoria_colores === categoriaTarifa(colores));
    if (!tarifa) return [];
    return [{ texto: `Impresión, ${tarifa.nombre.toLowerCase()}${cara}`, valor: Number(tarifa.costo_por_kg), editable: { tipo: "impresion", id: tarifa.id, nombre: `Impresión, ${tarifa.nombre.toLowerCase()}`, valor: tarifa.costo_por_kg } }];
  };
  const costos: LineaCosto[] = desglose && fila ? [
    { texto: `Material: ${fila.nombre}`, valor: desglose.material, editable: { tipo: "material", id: fila.id, nombre: fila.nombre, valor: fila.costo_por_kg } },
    ...(medidas.coloresA ? lineaTarifa(medidas.coloresA, medidas.coloresB ? ", cara A" : "") : []),
    ...(medidas.coloresB ? lineaTarifa(medidas.coloresB, ", cara B") : []),
    ...lineaParametro("mano_obra", desglose.manoObra),
    ...lineaParametro("costos_indirectos", desglose.indirectos),
  ] : [];
  const lineaFactor: LineaCosto | null = datos.factura && factor
    ? { texto: factor.nombre, valor: Number(factor.valor), editable: { tipo: "parametro", id: factor.id, nombre: factor.nombre, valor: factor.valor, esFactor: true } } : null;

  // ── Descuento: se escribe en una casilla y la otra sale sola ──
  const { en, valor } = datos.descuento;
  const subtotal = precio?.subtotal ?? 0;
  const redondo = (cuanto: number) => (cuanto ? numero(cuanto, 2).replaceAll(".", "") : "");
  const enPorcentaje = en === "porcentaje" ? valor : precio && !precio.descuentoExcesivo ? redondo(Number(porcentajeDeMonto(leerCantidad(valor), subtotal))) : "";
  const enBs = en === "monto" ? valor : precio && !precio.descuentoExcesivo ? redondo(subtotal * leerNumero(valor, 8) / 100) : "";

  // Con un descuento que no se puede aplicar no se sigue: la oferta saldría sin él.
  const descuentoMal = descuentoMalEscrito(datos.descuento) ? "El descuento no es un número."
    : precio?.descuentoExcesivo ? "El descuento es igual o mayor que el total." : "";

  // ── Oferta ──
  const categoria = categorias.find((c) => c.activo && c.nombre.trim().toLowerCase() === (bolsa ? "bolsas" : "bobinas"))
    ?? categorias.find((c) => c.activo && c.nombre.toLowerCase().includes(bolsa ? "bolsa" : "bobina"));
  const ofertaBloqueada = !categoria ? `Falta la categoría ${bolsa ? "Bolsas" : "Bobinas"} en Productos.`
    : bolsa && TROQUELES_SIN_OFERTA.has(datos.troquel) ? `Ofertas comerciales todavía no acepta el troquel ${etiquetaDe(TROQUELES, datos.troquel)}.` : "";

  const crearOferta = async () => {
    if (creando.current || !cliente.cuentaId || !categoria || !calculado.precio || !precio || descuentoMal) return;
    creando.current = true;
    setCliente((actual) => ({ ...actual, abierto: false }));
    setAviso("");
    try {
      const respuesta = await formalizar.mutateAsync(armarOferta({
        datos, medidas, producto, categoriaId: categoria.id, precioLista: calculado.precio, descuentoPorcentaje: precio.descuento.porcentaje,
        clienteId: cliente.cuentaId, contactoId: cliente.contactoId, ahora: new Date(),
      }));
      const enlace = `/requerimientos/${respuesta.solicitud_comercial}?version=${respuesta.cotizacion_version}`;
      if (estado === "no_viable" && respuesta.revision_tecnica) setRevision({ enlace, numero: respuesta.numero });
      else void navigate(enlace, { state: { clienteAsignado: respuesta.cliente_asignado === true } });
    } catch (fallo) {
      setAviso(`No se creó la oferta. ${fallo instanceof Error ? fallo.message : "Intenta otra vez."}`);
    } finally {
      creando.current = false;
    }
  };

  const siguienteCliente = () => {
    setDatos(DATOS_VACIOS);
    setPropios({});
    setAviso("");
    setRevision(null);
    setDetalles(false);
    setCliente({ abierto: false, cuentaId: null, contactoId: null });
    primerCampo.current?.querySelector("input")?.focus();
  };

  const conMateriales = materialesConPrecio(materiales);
  const colores = coloresDe(materiales, datos.material);
  const cambiarMaterial = (material: TipoMaterialCotizador) => {
    const nuevos = coloresDe(materiales, material);
    cambiar({
      material,
      color: nuevos.includes(datos.color) ? datos.color : nuevos.includes("Blanco") ? "Blanco" : nuevos[0] ?? "",
      ...(tienePeso(material) ? {} : { porKilos: true }),
    });
  };
  const resumenDetalles = [etiquetaDe(CAPAS, datos.capas), ...(bolsa ? [`sello ${etiquetaDe(SELLOS, datos.sello)}`, `troquel ${etiquetaDe(TROQUELES, datos.troquel)}`] : [])].join(", ");

  return (
    <>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(20rem,1fr)]">
        <div className="space-y-5 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
          <Opciones etiqueta="Producto" ocultarEtiqueta valor={datos.tipo} opciones={[["bolsa", "Bolsa"], ["bobina", "Bobina"]] as const} onCambio={(tipo) => cambiar({ tipo, largo: tipo === datos.tipo ? datos.largo : "" })} />
          <div ref={primerCampo} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <CampoNumero etiqueta="Ancho abierto (cm)" valor={datos.ancho} falta={faltan("ancho")} onCambio={(ancho) => cambiar({ ancho })} />
            <CampoNumero etiqueta={bolsa ? "Largo abierto (cm)" : "Metros por rollo"} valor={datos.largo} falta={faltan("largo")} onCambio={(largo) => cambiar({ largo })} />
            <CampoNumero etiqueta="Espesor (µm)" valor={datos.micraje} falta={faltan("micraje")} onCambio={(micraje) => cambiar({ micraje })} />
          </div>
          {conMateriales.length > 0 && <Opciones etiqueta="Material" valor={datos.material} opciones={conMateriales.map((tipo) => [tipo, NOMBRE_MATERIAL[tipo]] as const)} onCambio={cambiarMaterial} />}
          <div className="grid gap-3 sm:grid-cols-3">
            <CampoLista etiqueta="Color" valor={datos.color} falta={!materialesQuery.isLoading && faltan("color")} onCambio={(color) => cambiar({ color })}>
              {!colores.includes(datos.color) && <option value={datos.color}>{materialesQuery.isLoading ? "Cargando…" : "Elegir"}</option>}
              {colores.map((color) => <option key={color}>{color}</option>)}
            </CampoLista>
            <CampoNumero etiqueta="Cantidad" valor={datos.cantidad} falta={faltan("cantidad")} onCambio={(cantidad) => cambiar({ cantidad })} />
            <Opciones etiqueta="En" valor={datos.porKilos ? "kg" : "unidad"} opciones={[["unidad", bolsa ? "Bolsas" : "Rollos"], ["kg", "Kilos"]] as const} onCambio={(unidad) => cambiar({ porKilos: unidad === "kg" })} />
          </div>
          <div className="space-y-3">
            <Opciones etiqueta="Impresión" valor={datos.caras} opciones={CARAS} onCambio={(caras) => cambiar({ caras })} />
            {datos.caras > 0 && (
              <Cara
                titulo={datos.caras === 2 ? "Cara A" : "Colores"} colores={datos.coloresA} exacto={datos.exactoA} falta={faltan("coloresA")}
                onColores={(coloresA) => cambiar({ coloresA })} onExacto={(exactoA) => cambiar({ exactoA })}
              />
            )}
            {datos.caras === 2 && (
              <Cara
                titulo="Cara B" colores={datos.coloresB} exacto={datos.exactoB} falta={faltan("coloresB")}
                onColores={(coloresB) => cambiar({ coloresB })} onExacto={(exactoB) => cambiar({ exactoB })}
              />
            )}
            {datos.caras > 0 && <Opciones etiqueta="Color de la impresión" valor={datos.tratamiento} opciones={TRATAMIENTOS} onCambio={(tratamiento) => cambiar({ tratamiento })} />}
          </div>
          {bolsa && (
            <div className="space-y-3">
              <Opciones etiqueta="¿Lleva fuelle?" valor={datos.fuelle ? "si" : "no"} opciones={[["no", "No"], ["si", "Sí"]] as const} onCambio={(fuelle) => cambiar({ fuelle: fuelle === "si" })} />
              {datos.fuelle && (
                <div className="grid grid-cols-2 gap-3">
                  <CampoNumero etiqueta="Cada lado (cm)" valor={datos.fuelleLado} falta={faltan("fuelle") || medidas.fuelleGrande} onCambio={(fuelleLado) => cambiar({ fuelleLado })} />
                  <CampoNumero etiqueta="Fondo (cm)" valor={datos.fuelleFondo} falta={faltan("fuelle") || medidas.fuelleGrande} onCambio={(fuelleFondo) => cambiar({ fuelleFondo })} />
                </div>
              )}
            </div>
          )}
          <Plegable titulo={`Más detalles: ${resumenDetalles}`} abierto={detalles} onAbrir={setDetalles}>
            <div className="grid gap-3 pt-1 sm:grid-cols-3">
              <CampoLista etiqueta="Capas" valor={datos.capas} onCambio={(capas) => cambiar({ capas })}>{CAPAS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</CampoLista>
              {bolsa && <CampoLista etiqueta="Sello" valor={datos.sello} onCambio={(sello) => cambiar({ sello })}>{SELLOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</CampoLista>}
              {bolsa && <CampoLista etiqueta="Troquel" valor={datos.troquel} onCambio={(troquel) => cambiar({ troquel })}>{TROQUELES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</CampoLista>}
            </div>
          </Plegable>
          {margen && (
            <div>
              <Opciones etiqueta="Tipo de cliente (pone el margen)" valor={String(margen.id)} opciones={margenes.map((m) => [String(m.id), `${m.nombre} ${numero(m.porcentaje)} %`] as const)} onCambio={(margenId) => cambiar({ margenId })} />
              {explicaMargen(margen) && <p className="mt-1.5 text-sm text-muted-foreground">{explicaMargen(margen)}</p>}
            </div>
          )}
          <div role="group" aria-label="Descuento al cliente">
            <span className="text-sm font-semibold text-foreground">Descuento al cliente (opcional)</span>
            <div className="mt-1 grid grid-cols-2 gap-3">
              <CampoNumero etiqueta="En %" placeholder="0" valor={enPorcentaje} falta={en === "porcentaje" && Boolean(descuentoMal)} onCambio={(v) => cambiar({ descuento: { en: "porcentaje", valor: v } })} />
              <CampoNumero etiqueta="En Bs" placeholder="0" valor={enBs} falta={en === "monto" && Boolean(descuentoMal)} onCambio={(v) => cambiar({ descuento: { en: "monto", valor: v } })} />
            </div>
            <p className="mt-1.5 text-sm text-muted-foreground">Llena una y la otra se calcula sola.</p>
          </div>
          <Opciones etiqueta="Factura" valor={datos.factura ? "con" : "sin"} opciones={[["sin", "Sin factura"], ["con", "Con factura"]] as const} onCambio={(factura) => cambiar({ factura: factura === "con" })} />
        </div>

        <div ref={resultado} className="scroll-mt-4 lg:contents">
          <ResultadoCotizacion
            estado={estado} texto={texto} datos={datos} medidas={medidas} veredicto={estado === "error" || estado === "calculando" ? null : veredicto} precio={precio} sinPrecio={sinPrecio}
            pesoUnitario={pesoUnitario} desglose={desglose} costos={costos} margenNombre={margen?.nombre ?? ""} factorFactura={lineaFactor}
            aviso={aviso} ofertaBloqueada={ofertaBloqueada} descuentoMal={descuentoMal} creando={formalizar.isPending} enlaceOferta={revision?.enlace}
            onEditar={setEditando} onCrear={() => setCliente((actual) => ({ ...actual, abierto: true }))} onSiguiente={siguienteCliente}
            onReintentar={() => { tablas.filter((t) => t.isError).forEach((t) => void t.refetch()); evaluacion.reintentar(); }}
          />
        </div>
      </div>

      <div className={cn("sticky bottom-0 z-10 -mx-4 -mb-4 mt-4 flex items-center justify-between gap-3 px-4 py-2.5 text-white sm:-mx-6 sm:-mb-6 sm:px-6 lg:hidden", FONDO[estado])}>
        <p className="min-w-0 leading-tight">
          {precio && (estado === "viable" || estado === "por_confirmar")
            ? <><b className="block text-xl tabular-nums">Bs {dinero(precio.total)}</b><span className="text-sm">{TITULO[estado]}</span></>
            : <b>{TITULO[estado]}</b>}
        </p>
        <button type="button" onClick={() => resultado.current?.scrollIntoView({ behavior: "smooth", block: "start" })} className="min-h-11 shrink-0 rounded-lg bg-white px-4 text-sm font-bold text-slate-900">
          {precio && estado === "viable" ? "Ver precio" : "Ver detalle"}
        </button>
      </div>

      {editando && (
        <CambiarPrecioModal
          precio={editando} onClose={() => setEditando(null)}
          onSoloAqui={(codigo, nuevo) => setPropios((actual) => ({ ...actual, [codigo]: nuevo }))}
          onParaTodas={({ soloAqui }) => soloAqui && setPropios((actual) => ({ ...actual, [soloAqui]: undefined }))}
        />
      )}
      <NuevaOfertaModal
        open={cliente.abierto} cuentas={cuentas} cuentaId={cliente.cuentaId} contactoId={cliente.contactoId}
        onSelect={(cuentaId, contactoId) => setCliente((actual) => ({ ...actual, cuentaId, contactoId }))}
        onContinue={() => void crearOferta()} onCancel={() => setCliente((actual) => ({ ...actual, abierto: false }))}
      />
    </>
  );
}
