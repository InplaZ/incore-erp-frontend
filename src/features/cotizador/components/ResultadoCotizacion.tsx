import { useState } from "react";
import { Link } from "react-router-dom";

import { dinero, numero } from "@/features/comercial/utils/peso";
import type { DesglosePrecio } from "@/features/comercial/utils/precioCotizador";
import { cn } from "@/utils";

import { FONDO, NOMBRE_MATERIAL, tienePeso, TITULO, type DatosCotizar, type EstadoResultado, type Medidas, type PrecioFinal, type Veredicto } from "../cotizar.model";
import { Plegable } from "./campos";
import type { PrecioEditable } from "./CambiarPrecioModal";

const PRINCIPAL = "min-h-11 w-full rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50";
const SECUNDARIO = "min-h-11 w-full rounded-lg border border-border px-4 text-sm font-semibold text-foreground hover:bg-muted disabled:opacity-50";

export interface LineaCosto {
  texto: string;
  valor: number;
  editable?: PrecioEditable;
  /** Valor general cuando esta cotización usa otro. */
  general?: string;
}

interface Props {
  estado: EstadoResultado;
  texto: string;
  datos: DatosCotizar;
  medidas: Medidas;
  veredicto: Veredicto | null;
  precio: PrecioFinal | null;
  /** Por qué no hay precio aunque se pueda fabricar. */
  sinPrecio: string;
  pesoUnitario: number;
  desglose: DesglosePrecio | null;
  costos: LineaCosto[];
  margenNombre: string;
  factorFactura: LineaCosto | null;
  aviso: string;
  ofertaBloqueada: string;
  descuentoMal: string;
  creando: boolean;
  enlaceOferta?: string;
  onEditar: (precio: PrecioEditable) => void;
  onCrear: () => void;
  onSiguiente: () => void;
  onReintentar: () => void;
}

const Aviso = ({ fuerte, children }: { fuerte: string; children: string }) => (
  <p className="rounded-lg bg-amber-100 px-3 py-2.5 text-sm text-amber-900 dark:bg-amber-400/15 dark:text-amber-200"><b>{fuerte}</b> {children}</p>
);

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="min-w-0 rounded-lg bg-muted dark:bg-background px-3 py-2">
      <dt className="text-sm text-muted-foreground">{etiqueta}</dt>
      <dd className="text-lg font-bold tabular-nums text-foreground">{valor}</dd>
    </div>
  );
}

function Costo({ linea, onEditar }: { linea: LineaCosto; onEditar: (precio: PrecioEditable) => void }) {
  return (
    <li className="flex min-h-11 items-center justify-between gap-2">
      <span className="min-w-0">{linea.texto}{linea.general && <small className="block text-muted-foreground">Solo aquí. Para todas: {numero(linea.general, 4)}</small>}</span>
      <span className="flex shrink-0 items-center gap-1 tabular-nums">
        <b>{linea.editable?.esFactor ? `× ${numero(linea.valor, 4)}` : dinero(linea.valor)}</b>
        {linea.editable && <button type="button" onClick={() => onEditar(linea.editable!)} aria-label={`Cambiar ${linea.texto}`} className="min-h-9 rounded px-2 font-semibold text-primary hover:bg-muted">Cambiar</button>}
      </span>
    </li>
  );
}

const Suma = ({ texto, valor, fuerte }: { texto: string; valor: string; fuerte?: boolean }) => (
  <li className={cn("flex min-h-11 items-center justify-between gap-2 tabular-nums", fuerte && "font-bold")}><span>{texto}</span><span className="shrink-0">{valor}</span></li>
);

function Precio({ datos, medidas, precio, pesoUnitario }: { datos: DatosCotizar; medidas: Medidas; precio: PrecioFinal; pesoUnitario: number }) {
  const bolsa = datos.tipo === "bolsa";
  const [una, varias] = bolsa ? ["bolsa", "bolsas"] : ["rollo", "rollos"];
  const salen = pesoUnitario ? Math.floor(precio.kilos / pesoUnitario + 1e-9) : 0;
  const detalle = [
    datos.porKilos ? (salen ? `Salen unas ${numero(salen, 0)} ${varias}` : "") : `Son ${numero(precio.kilos, 2)} kg`,
    pesoUnitario ? (bolsa ? `${numero(pesoUnitario * 1000, 1)} g cada bolsa` : `${numero(pesoUnitario, 2)} kg cada rollo`) : "",
    medidas.fuelleLado || medidas.fuelleFondo ? `cerrada mide ${numero(medidas.anchoCerrado, 2)} × ${numero(medidas.largoCerrado, 2)} cm` : "",
  ].filter(Boolean).join(", ");
  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm text-muted-foreground">Total para {numero(medidas.cantidad)} {datos.porKilos ? "kg" : medidas.cantidad === 1 ? una : varias}, {datos.factura ? "con factura" : "sin factura"}</p>
        <p className="text-4xl font-extrabold leading-tight tabular-nums text-foreground">Bs {dinero(precio.total)}</p>
        {precio.descuento.monto > 0 && <p className="text-sm">Antes Bs {dinero(precio.subtotal)}. Descuento de Bs {dinero(precio.descuento.monto)} ({numero(precio.descuento.porcentaje, 2)} %).</p>}
      </div>
      <dl className="grid grid-cols-2 gap-2">
        <Dato etiqueta={`Por ${una}`} valor={precio.porUnidad === null ? "Sin peso" : `Bs ${precio.porUnidad < 1 ? precio.porUnidad.toLocaleString("es-BO", { minimumFractionDigits: 3, maximumFractionDigits: 3 }) : dinero(precio.porUnidad)}`} />
        <Dato etiqueta="Por kilo" valor={`Bs ${dinero(precio.porKilo)}`} />
      </dl>
      {detalle && <p className="text-sm text-muted-foreground">{detalle}.</p>}
      {precio.bajoElCosto && <Aviso fuerte="Con ese descuento vendes por debajo del costo.">Puedes seguir igual.</Aviso>}
      {precio.kilos < 100 && <Aviso fuerte="Son menos de 100 kg.">Puedes cotizar igual.</Aviso>}
    </div>
  );
}

export default function ResultadoCotizacion(props: Props) {
  const { estado, datos, veredicto, precio, desglose, creando, onSiguiente } = props;
  const [verCostos, setVerCostos] = useState(false);
  const [verMaquinas, setVerMaquinas] = useState(false);
  const conPrecio = estado === "viable" || estado === "por_confirmar";
  const siguiente = <button type="button" onClick={onSiguiente} disabled={creando} className={SECUNDARIO}>Siguiente cliente</button>;

  return (
    <section aria-label="Resultado" className="overflow-hidden rounded-xl border border-border bg-card shadow-sm lg:sticky lg:top-4">
      <div aria-live="polite" className={cn("px-5 py-4 text-white", FONDO[estado])}>
        <h2 className="text-xl font-bold leading-tight">{TITULO[estado]}</h2>
        {props.texto && <p className="mt-1 text-sm">{props.texto}</p>}
      </div>
      <div className="space-y-4 px-5 py-4">
        {conPrecio && precio && <Precio datos={datos} medidas={props.medidas} precio={precio} pesoUnitario={props.pesoUnitario} />}
        {(conPrecio || estado === "no_viable") && !precio && props.sinPrecio && <Aviso fuerte="Falta el precio.">{props.sinPrecio}</Aviso>}
        {conPrecio && (
          <div className="space-y-2">
            {estado === "por_confirmar" && <p className="text-sm text-muted-foreground">Al crear la oferta, Producción la recibe en Revisión técnica antes de enviarla.</p>}
            {props.ofertaBloqueada && <Aviso fuerte="No se puede crear la oferta desde aquí.">{props.ofertaBloqueada}</Aviso>}
            {props.descuentoMal && <Aviso fuerte={props.descuentoMal}>No se aplicó. Corrígelo o bórralo para seguir.</Aviso>}
            <button type="button" onClick={props.onCrear} disabled={creando || !precio || Boolean(props.ofertaBloqueada || props.descuentoMal)} className={PRINCIPAL}>{creando ? "Creando la oferta…" : "Crear oferta comercial"}</button>
            {siguiente}
            <p className="text-sm text-muted-foreground">No se guarda nada si no creas la oferta.</p>
          </div>
        )}
        {estado === "no_viable" && (
          <div className="space-y-2">
            <p className="text-sm">El precio aparece cuando la medida se puede fabricar. Cambia la medida con el cliente o pide que Producción la revise.</p>
            {props.ofertaBloqueada && <Aviso fuerte="No se puede pedir la revisión desde aquí.">{props.ofertaBloqueada}</Aviso>}
            {props.descuentoMal && <Aviso fuerte={props.descuentoMal}>No se aplicó. Corrígelo o bórralo para seguir.</Aviso>}
            <button type="button" onClick={props.onCrear} disabled={creando || !precio || Boolean(props.ofertaBloqueada || props.descuentoMal)} className={PRINCIPAL}>{creando ? "Enviando a Producción…" : "Pedir revisión a Producción"}</button>
            {siguiente}
          </div>
        )}
        {estado === "en_revision" && (
          <div className="space-y-2">
            <p className="text-sm">Si lo aprueba, sigues desde Ofertas comerciales. Si lo observa, verás ahí el motivo.</p>
            {props.enlaceOferta && <Link to={props.enlaceOferta} className={cn(PRINCIPAL, "flex items-center justify-center")}>Ver la oferta en borrador</Link>}
            {siguiente}
          </div>
        )}
        {estado === "error" && <button type="button" onClick={props.onReintentar} className={PRINCIPAL}>Volver a intentar</button>}
        {(estado === "falta" || estado === "fuelle") && <p className="text-sm text-muted-foreground">El precio aparece solo, sin botón de calcular.</p>}
        {props.aviso && <p role="alert" className="rounded-lg bg-red-100 px-3 py-2.5 text-sm text-red-900 dark:bg-red-400/15 dark:text-red-200">{props.aviso}</p>}

        {conPrecio && precio && desglose && (
          <Plegable titulo="Cómo sale el precio por kilo" abierto={verCostos} onAbrir={setVerCostos}>
            <ul className="divide-y divide-border text-sm">
              {props.costos.map((linea) => <Costo key={linea.texto} linea={linea} onEditar={props.onEditar} />)}
              <Suma fuerte texto="Costo" valor={dinero(desglose.costoBase)} />
              <Suma texto={`Margen ${props.margenNombre.toLowerCase()}, ${numero(desglose.margen.porcentaje)} %`} valor={dinero(desglose.margen.monto)} />
              {props.factorFactura && <Costo linea={props.factorFactura} onEditar={props.onEditar} />}
              {precio.descuento.monto > 0 && <Suma texto={`Descuento al cliente, ${numero(precio.descuento.porcentaje, 2)} %`} valor={`− ${dinero(desglose.precio - precio.porKilo)}`} />}
              <Suma fuerte texto="Precio por kilo" valor={`Bs ${dinero(precio.porKilo)}`} />
            </ul>
            {!tienePeso(datos.material) && <p className="mt-2 text-sm text-muted-foreground">El {NOMBRE_MATERIAL[datos.material]} no tiene peso por medida: por eso se cotiza por kilos.</p>}
          </Plegable>
        )}
        {veredicto && veredicto.areas.length > 0 && (
          <Plegable titulo="Ver todas las máquinas" abierto={verMaquinas} onAbrir={setVerMaquinas}>
            <div className="space-y-3 text-sm">
              {veredicto.areas.map((area) => (
                <div key={area.nombre}>
                  <p className="font-semibold">{area.nombre}</p>
                  {area.maquinas.length === 0 && <p className="text-muted-foreground">No hay máquinas registradas en esta área.</p>}
                  <ul>
                    {area.maquinas.map((maquina) => (
                      <li key={maquina.nombre} className="text-muted-foreground">
                        <span className="font-medium text-foreground">{maquina.nombre}:</span> {maquina.estado === "apta" ? `sí puede${maquina.nota ? `, ${maquina.nota}` : ""}` : maquina.nota || "por confirmar"}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Plegable>
        )}
      </div>
    </section>
  );
}
