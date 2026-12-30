import { useMemo } from "react";

import { useAuthStore } from "@/app/store/auth.store";

import { esMia, fechaDe, grupoDe, type GrupoAgenda } from "./agenda.model";
import { contactoParaLlamar } from "./clientes.model";
import { useActividadesComerciales, useCuentasComerciales, useNegociaciones } from "./comercial.hooks";
import type { ActividadComercial, CuentaComercial, OfertaNegociacion } from "./comercial.types";
import { fechaDeOferta, grupoDeOferta } from "./negociacion.model";
import { getClientName } from "./utils/comercial.formatters";

export type ItemAgenda = {
  id: string;
  fecha: Date;
  grupo: GrupoAgenda;
  mia: boolean;
  texto: string;
  cliente?: CuentaComercial;
  /** Depende de Producción: la ejecutiva no tiene nada que hacer todavía. */
  enEspera?: boolean;
  /** De qué pedido u oferta ya terminada es esta actividad. */
  sobre?: OfertaNegociacion;
} & ({ oferta: OfertaNegociacion; actividad?: undefined } | { actividad: ActividadComercial; oferta?: undefined });

export const estaAbierta = (actividad: ActividadComercial) => actividad.estado === "pendiente" || actividad.estado === "en_proceso";
const programada = (actividad: ActividadComercial) => new Date(actividad.fecha_programada).getTime();

/** Lo que hay que atender hoy: lo atrasado y lo de hoy. */
export const esParaHoy = (item: ItemAgenda) => item.grupo === "atrasadas" || item.grupo === "hoy";

/** Una entrada por oferta, más las actividades sin oferta y el seguimiento de los pedidos. */
export function useAgenda() {
  const usuarioId = useAuthStore((state) => state.user?.id);
  const ofertas = useNegociaciones();
  const actividades = useActividadesComerciales();
  const clientes = useCuentasComerciales();

  // Se renueva con los datos, por si la página queda abierta de un día para otro.
  const { ahora, items } = useMemo(() => {
    const ahora = new Date();
    const porId = new Map(clientes.data?.map((item) => [item.id, item]));
    // Con una oferta en curso, sus actividades se ven dentro de ella.
    const enCurso = new Set(ofertas.data?.filter((item) => item.turno !== "terminada").map((item) => item.solicitud));
    const deSolicitud = new Map<number, OfertaNegociacion>();
    // La aceptada manda: es la que tiene el pedido.
    ofertas.data?.forEach((item) => { if (item.pedido || !deSolicitud.has(item.solicitud)) deSolicitud.set(item.solicitud, item); });
    const contacto = (cliente?: CuentaComercial) => {
      const persona = cliente && contactoParaLlamar(cliente);
      return [persona?.nombre, persona?.telefono];
    };
    const unir = (...partes: unknown[]) => partes.filter(Boolean).join(" ");

    const deOfertas = (ofertas.data ?? []).map((oferta): ItemAgenda => {
      const cliente = porId.get(oferta.cuenta_comercial);
      const base = {
        id: `oferta-${oferta.id}`, oferta, cliente, mia: oferta.mia,
        texto: unir(oferta.numero, oferta.pedido?.numero, oferta.cliente, oferta.descripcion, oferta.ejecutivo, `oferta #${oferta.solicitud}`, ...contacto(cliente)),
      };
      if (oferta.situacion === "en_revision") {
        // Solo cuenta lo que ella agendó; el recordatorio automático no le sirve hasta que Producción responda.
        const propia = (actividades.data ?? [])
          .filter((item) => item.solicitud_comercial === oferta.solicitud && estaAbierta(item) && item.tipo !== "seguimiento")
          .sort((a, b) => programada(a) - programada(b))[0];
        return propia
          ? { ...base, fecha: fechaDe(propia), grupo: grupoDe(propia, ahora) }
          : { ...base, fecha: fechaDeOferta(oferta), grupo: "proximas", enEspera: true };
      }
      return { ...base, fecha: fechaDeOferta(oferta), grupo: grupoDeOferta(oferta, ahora) };
    });
    const sueltas = (actividades.data ?? []).filter((item) => {
      const solicitud = item.solicitud_comercial ?? 0;
      if (enCurso.has(solicitud)) return false;
      // Terminada la oferta, lo que agendó la ejecutiva sigue pendiente; lo ya hecho queda en su conversación.
      return !deSolicitud.has(solicitud) || (estaAbierta(item) && item.tipo !== "seguimiento");
    }).map((actividad): ItemAgenda => {
      const sobre = deSolicitud.get(actividad.solicitud_comercial ?? 0);
      const cliente = porId.get(actividad.cuenta_comercial);
      return {
        id: `actividad-${actividad.id}`, actividad, sobre, cliente, fecha: fechaDe(actividad), grupo: grupoDe(actividad, ahora),
        mia: esMia(actividad, cliente, usuarioId),
        texto: unir(actividad.descripcion, actividad.resultado, sobre?.numero, sobre?.pedido?.numero, cliente && getClientName(cliente), cliente?.alias, cliente?.ejecutivo_nombre, ...contacto(cliente)),
      };
    });
    return { ahora, items: [...deOfertas, ...sueltas] };
  }, [ofertas.data, actividades.data, clientes.data, usuarioId]);

  /** Actividades abiertas de una oferta, de la más próxima a la más lejana. */
  const pendientesDe = (oferta: OfertaNegociacion) => (actividades.data ?? [])
    .filter((item) => item.solicitud_comercial === oferta.solicitud && estaAbierta(item))
    .sort((a, b) => programada(a) - programada(b));

  return {
    items,
    ahora,
    pendientesDe,
    cargando: ofertas.isLoading || actividades.isLoading || clientes.isLoading,
    error: ofertas.isError || actividades.isError,
    recargar: () => { void ofertas.refetch(); void actividades.refetch(); },
  };
}
