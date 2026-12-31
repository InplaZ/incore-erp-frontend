import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { api } from "@/api/api.config";
import type { PesosProductoResponse } from "@/features/comercial/components/ofertas/PesoProducto";
import { viabilidadApi } from "@/features/viabilidad/viabilidad.api";

import type { ProductoCotizado } from "./cotizar.model";

const ESPERA = 350;

/** El valor cuando se deja de escribir. */
function useReposo(valor: string) {
  const [quieto, setQuieto] = useState(valor);
  useEffect(() => {
    const reloj = window.setTimeout(() => setQuieto(valor), ESPERA);
    return () => window.clearTimeout(reloj);
  }, [valor]);
  return quieto;
}

/**
 * Pregunta al sistema si se puede fabricar y cuánto pesa, mientras se escribe.
 * Usa los mismos cálculos que Ofertas comerciales y no guarda nada.
 */
export function useEvaluacion(producto: ProductoCotizado, pedido: { cantidad: number; unidad: string }, completo: boolean) {
  const actual = JSON.stringify({ producto, pedido });
  const consultado = useReposo(actual);
  const datos = JSON.parse(consultado) as { producto: ProductoCotizado; pedido: typeof pedido };
  const alDia = consultado === actual;

  const viabilidad = useQuery({
    queryKey: ["cotizador", "se-puede", datos.producto],
    queryFn: ({ signal }) => viabilidadApi.evaluarProducto({ previsualizar: true, datos_especificacion: datos.producto }, signal),
    enabled: completo && alDia,
    // Una máquina puede pararse mientras se cotiza.
    staleTime: 30_000,
    retry: 1,
  });
  const peso = useQuery({
    queryKey: ["cotizador", "peso", datos],
    queryFn: () => api.post<PesosProductoResponse>("/comercial/cotizaciones/calcular-peso/", {
      cantidad: datos.pedido.cantidad, unidad_comercial: datos.pedido.unidad, datos_especificacion: datos.producto,
    }),
    enabled: completo && alDia,
    retry: 1,
  });

  const listo = completo && alDia;
  return {
    viabilidad: listo ? viabilidad.data ?? null : null,
    peso: listo ? peso.data ?? null : null,
    calculando: completo && (!alDia || viabilidad.isLoading || peso.isLoading),
    error: listo && !viabilidad.isLoading && !peso.isLoading && (viabilidad.isError || peso.isError),
    reintentar: () => { void viabilidad.refetch(); void peso.refetch(); },
  };
}
