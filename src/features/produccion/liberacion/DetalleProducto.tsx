import { useEffect, useState, type FormEvent } from "react";
import { Check, ImageOff } from "lucide-react";
import { Link } from "react-router-dom";

import SubirFotoButton from "@/features/productos/SubirFotoButton";
import CambiosProduccion from "../components/CambiosProduccion";
import { useAccionEjecucion } from "../ejecucion/ejecucion.hooks";
import { fechaCorta, fmt, kgTexto, mensajeError } from "../programacion/programacion.model";
import { cuando } from "../wip/wip.model";
import { liberacionApi, useNumero } from "./liberacion.api";
import { ESTADOS, avisoOficiales, avisoPedido, entregaDe, fichaDe, lista, type ProductoPorHomologar } from "./liberacion.model";
import type { DatosHomologacion, OrdenLiberacion } from "./liberacion.types";

function Orden({ orden: o }: { orden: OrdenLiberacion }) {
  const { revision, cambios } = o;
  const aviso = avisoPedido(o);
  const unidad = o.producto?.unidad || "unid.";
  const entrega = entregaDe(o);
  const cambio = cambios.modificados.length + cambios.completados.length + cambios.correcciones.length > 0;
  return (
    <li>
      <div className="lib-orden">
        <div>
          <b>{[o.orden_produccion.numero, o.pedido?.numero, o.pedido?.cliente].filter(Boolean).join(" · ")}</b>
          <span>
            {fmt(o.objetivo, 0)} {unidad.toLowerCase()}{o.kg_objetivo && unidad !== "kg" ? ` (${kgTexto(o.kg_objetivo)} kg)` : ""}
            {" · "}{entrega ? <>entrega <b>{fechaCorta(entrega)}</b></> : "sin fecha de entrega"}
          </span>
          <small>
            Aprobó {revision.usuario || "la ejecutiva"}{revision.fecha && `, ${cuando(revision.fecha)}`}
            {o.lote && ` · Lote ${o.lote}`}{o.ruta.length > 0 && ` · ${o.ruta.join(" → ")}`}
          </small>
          {o.observaciones && <small>Observaciones de la orden: {o.observaciones}</small>}
        </div>
        <p className={`lib-aviso-pedido ${aviso.tono}`}>
          {aviso.texto}
          {aviso.tono === "listo" && <> <Link className="pid-link" to={`/produccion/ejecucion?id=${o.orden_produccion.id}`}>Ver en Ejecución</Link></>}
        </p>
      </div>
      {cambio && <div className="lib-cambios"><CambiosProduccion cambios={cambios} /></div>}
    </li>
  );
}

function Arte({ url, nombre, impreso }: { url: string | null; nombre: string; impreso: boolean }) {
  const [fallo, setFallo] = useState(false);
  if (!url) return impreso ? <div className="lib-arte falta">Falta cargar el arte</div> : null;
  if (fallo) return <div className="lib-arte falta"><ImageOff aria-hidden /> No se pudo abrir la imagen</div>;
  return (
    <a className="lib-arte" href={url} target="_blank" rel="noreferrer" title="Ver en grande">
      <img src={url} alt={`${impreso ? "Arte" : "Foto"} de ${nombre}`} onError={() => setFallo(true)} />
      <span>Ver en grande</span>
    </a>
  );
}

/** Espera a que se deje de escribir para no consultar por cada tecla. */
function usePausa(valor: string) {
  const [quieto, setQuieto] = useState(valor);
  useEffect(() => {
    const espera = window.setTimeout(() => setQuieto(valor), 300);
    return () => window.clearTimeout(espera);
  }, [valor]);
  return quieto;
}

type Vista = "numero" | "confirmar" | "rechazar";

function Homologar({ producto: p, ultimo, ocupado, error, onEnviar, onCambio }: {
  producto: ProductoPorHomologar & { homologacion: NonNullable<ProductoPorHomologar["homologacion"]> };
  ultimo: string;
  ocupado: boolean;
  /** Lo que respondió el servidor al último intento. */
  error: string;
  onEnviar: (datos: DatosHomologacion) => void;
  onCambio: () => void;
}) {
  const h = p.homologacion;
  const [vista, setVista] = useState<Vista>("numero");
  const [texto, setTexto] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [motivo, setMotivo] = useState("");
  const [falta, setFalta] = useState("");
  const numero = texto.trim();
  const consulta = useNumero(usePausa(numero), h.producto.id);
  const respuesta = numero && consulta.data?.numero === numero ? consulta.data : null;
  const dueno = respuesta?.usado_por;

  const ir = (v: Vista) => {
    setVista(v);
    setFalta("");
    onCambio();
  };
  const revisar = (e: FormEvent) => {
    e.preventDefault();
    if (!numero) setFalta("Escribe el número de homologación.");
    else if (dueno) setFalta("Ese número ya está usado.");
    else ir("confirmar");
  };
  const rechazar = (e: FormEvent) => {
    e.preventDefault();
    if (!motivo.trim()) setFalta("Escribe por qué no se puede homologar.");
    else onEnviar({ decision: "rechazar", observaciones: motivo.trim() });
  };
  const alerta = (falta || error) && <p className="pid-banner error" role="alert">{falta || error}</p>;

  if (vista === "confirmar") {
    return (
      <>
        <h3>¿Homologar con este número?</h3>
        <dl className="lib-confirmar">
          <dt>Número</dt><dd className="lib-numero">{numero}</dd>
          <dt>Producto</dt><dd>{p.nombre}</dd>
          <dt>Sirve para</dt><dd>{lista(p.ordenes.map(o => o.orden_produccion.numero))}</dd>
          {observaciones.trim() && <><dt>Observaciones</dt><dd>{observaciones.trim()}</dd></>}
        </dl>
        <p className="lib-atencion"><b>No se puede deshacer.</b> El número queda fijo y la ficha del producto ya no se podrá editar.</p>
        {alerta}
        <div className="lib-botones">
          <button type="button" className="pid-btn blue" autoFocus disabled={ocupado} onClick={() => onEnviar({ decision: "homologar", numero, observaciones: observaciones.trim() })}>Sí, homologar</button>
          <button type="button" className="pid-btn" disabled={ocupado} onClick={() => ir("numero")}>Volver</button>
        </div>
      </>
    );
  }

  if (vista === "rechazar") {
    return (
      <form aria-label="Rechazar la homologación" onSubmit={rechazar}>
        <h3>Rechazar la homologación</h3>
        <label className="lib-campo"><span>¿Por qué no se puede homologar?</span>
          <input className="pid-input" autoFocus placeholder="Por ejemplo: el arte no es el definitivo" value={motivo} onChange={e => { setMotivo(e.target.value); setFalta(""); }} />
        </label>
        <p className="lib-nota">Se avisa al Jefe de Producción y a la ejecutiva del pedido.</p>
        {alerta}
        <div className="lib-botones">
          <button type="submit" className="pid-btn lib-rechazar" disabled={ocupado}>Rechazar</button>
          <button type="button" className="pid-btn" disabled={ocupado} onClick={() => ir("numero")}>Volver</button>
        </div>
      </form>
    );
  }

  const tono = dueno ? "usado" : respuesta ? "libre" : "";
  return (
    <form aria-label="Homologar producto" onSubmit={revisar}>
      <h3>{p.estado === "rechazado" ? "Homologación rechazada" : "Poner el número"}</h3>
      {p.estado === "rechazado" && (
        <p className="pid-banner error">
          <b>Se rechazó por:</b> {h.observaciones || "sin motivo anotado"}
          {h.usuario && <small>{h.usuario}{h.fecha && `, ${cuando(h.fecha)}`}</small>}
          Cuando esté corregido, homológalo aquí mismo.
        </p>
      )}
      {h.impreso && (
        <p className={`lib-revisar${h.imagen ? "" : " falta"}`}>
          <b>{h.imagen ? "Arte cargado" : "Falta cargar el arte"}</b>
          <span>{h.imagen ? "Mira en la ficha que sea el definitivo." : "Súbelo en la ficha de esta pantalla o en Productos."}</span>
        </p>
      )}
      <label className="lib-campo"><span>N.º de homologación</span>
        <input className={`pid-input lib-escribir ${tono}`} autoComplete="off" maxLength={50} aria-describedby="lib-numero-aviso" value={texto} onChange={e => { setTexto(e.target.value); setFalta(""); onCambio(); }} />
      </label>
      <p id="lib-numero-aviso" className={`lib-numero-aviso ${tono}`} role="status">
        {!numero ? (ultimo ? `El último que se puso es ${ultimo}.` : "Todavía no se puso ninguno.")
          : dueno ? `El ${numero} ya es de ${dueno}. Usa otro.`
          : respuesta ? "Está libre."
          : consulta.isError ? "No se pudo comprobar ahora; se revisa al homologar." : "Comprobando…"}
      </p>
      <label className="lib-campo"><span>Observaciones (opcional)</span>
        <input className="pid-input" value={observaciones} onChange={e => setObservaciones(e.target.value)} />
      </label>
      {alerta}
      <div className="lib-botones">
        <button type="submit" className="pid-btn blue" disabled={ocupado}>Homologar</button>
        {p.estado === "pendiente" && <button type="button" className="pid-btn" disabled={ocupado} onClick={() => ir("rechazar")}>Rechazar</button>}
      </div>
    </form>
  );
}

export function DetalleProducto({ producto: p, siguiente, puedeHomologar, ultimo, onSeguir, onHecho }: {
  producto: ProductoPorHomologar;
  /** Otro producto que falta homologar. */
  siguiente: ProductoPorHomologar | undefined;
  puedeHomologar: boolean;
  ultimo: string;
  onSeguir: (p: ProductoPorHomologar) => void;
  /** Deja elegido este producto: al homologarlo cambia de filtro. */
  onHecho: () => void;
}) {
  const accion = useAccionEjecucion();
  const [hecho, setHecho] = useState("");
  const [error, setError] = useState("");
  const h = p.homologacion;
  const { label, tono } = ESTADOS[p.estado];
  const orden = p.ordenes[0];

  const enviar = (datos: DatosHomologacion) => {
    setHecho("");
    setError("");
    accion.mutate(async () => {
      const r = await liberacionApi.homologar(orden.orden_produccion.id, datos);
      setHecho(datos.decision === "homologar"
        ? `Homologado con el N.º ${datos.numero}.${avisoOficiales(r.pedidos_oficiales)}`
        : "Homologación rechazada. Ya se avisó.");
      return r;
    }, { onSuccess: onHecho, onError: e => { setHecho(""); setError(mensajeError(e)); } });
  };

  return (
    <>
      {hecho && !accion.isPending && <p className="pid-banner ok" role="status">{hecho}</p>}
      <section className="pid-card lib-tarjeta" aria-label="Producto">
        <span className={`pid-badge ${tono}`}>{label}{h?.numero && ` · N.º ${h.numero}`}</span>
        <h2>{p.nombre}</h2>
        <ul className="lib-ordenes">{p.ordenes.map(o => <Orden key={o.orden_produccion.id} orden={o} />)}</ul>
      </section>

      <div className="lib-dos">
        <section className="pid-card lib-tarjeta" aria-label="Ficha del producto">
          <h3>Ficha del producto</h3>
          <div className="lib-ficha">
            {h && (
              <div className="lib-imagen">
                <Arte key={h.imagen} url={h.imagen} nombre={p.nombre} impreso={h.impreso} />
                {/* Ya homologado, el arte nuevo es otra versión: va por «Cambiar diseño», en Productos. */}
                {h.impreso && puedeHomologar && p.estado !== "homologado" && <SubirFotoButton productoId={h.producto.id} tieneFoto={Boolean(h.imagen)} nombre="arte" />}
              </div>
            )}
            <dl>{fichaDe(orden).map(f => <div key={f.campo}><dt>{f.campo}</dt><dd>{f.valor}</dd></div>)}</dl>
          </div>
        </section>

        <section className="pid-card lib-tarjeta lib-paso" aria-label="Homologación">
          {!h ? (
            <p className="lib-atencion">Esta orden no tiene un producto de catálogo asociado: no se puede homologar.</p>
          ) : p.estado === "homologado" ? (
            <>
              <h3><Check aria-hidden /> Homologado</h3>
              <p className="lib-numero">N.º {h.numero}</p>
              {h.usuario && <p className="lib-nota">Homologó {h.usuario}{h.fecha && `, ${cuando(h.fecha)}`}</p>}
              {h.observaciones && <p className="lib-nota">Observaciones: {h.observaciones}</p>}
              {puedeHomologar && siguiente && <button type="button" className="pid-btn blue lib-seguir" onClick={() => onSeguir(siguiente)}>Seguir con {siguiente.nombre}</button>}
            </>
          ) : puedeHomologar ? (
            // Al rechazar vuelve al paso del número, ya con el motivo a la vista.
            <Homologar key={`${p.estado}${h.fecha}`} producto={{ ...p, homologacion: h }} ultimo={ultimo} ocupado={accion.isPending} error={error} onEnviar={enviar} onCambio={() => { setError(""); setHecho(""); }} />
          ) : (
            <>
              <h3>{label}</h3>
              {p.estado === "rechazado" && <p className="pid-banner error"><b>Se rechazó por:</b> {h.observaciones}</p>}
              <p className="lib-nota">La homologación la registra Almacenes.</p>
            </>
          )}
        </section>
      </div>
    </>
  );
}
