/// <reference types="google.maps" />
import { ZOOM_PUNTO, buscarDepartamento, mismoPunto, type DatosDireccion, type Lienzo, type Lugar, type OpcionesLienzo, type Punto, type ServicioMapa } from "./mapa";

/*
 * Necesita habilitadas «Maps JavaScript API», «Places API (New)» para buscar negocios y direcciones, y
 * «Geocoding API» para obtener la dirección del pin. La clave se restringe al dominio de INCORE.
 * VITE_GOOGLE_MAPS_MAP_ID se crea en la consola de Google; DEMO_MAP_ID es solo para pruebas.
 */
const MAP_ID = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID";

/** Rectángulo que contiene a Bolivia; incluye algunas zonas fronterizas. */
const BOLIVIA = { south: -22.91, west: -69.66, north: -9.66, east: -57.45 };

let carga: Promise<void> | null = null;

function cargarGoogle(): Promise<void> {
  carga ??= new Promise<void>((listo, fallo) => {
    const ventana = window as unknown as Record<string, unknown>;
    ventana.__incoreMapaListo = () => listo();
    const script = document.createElement("script");
    const parametros = new URLSearchParams({
      key: import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? "",
      v: "weekly", loading: "async", language: "es", region: "BO", callback: "__incoreMapaListo",
    });
    script.src = `https://maps.googleapis.com/maps/api/js?${parametros}`;
    script.async = true;
    script.onerror = () => {
      script.remove();
      carga = null;
      fallo(new Error("No se pudo cargar Google Maps"));
    };
    document.head.append(script);
  });
  return carga;
}

async function crearLienzo(contenedor: HTMLElement, { centro, zoom, punto, alMover }: OpcionesLienzo): Promise<Lienzo> {
  await cargarGoogle();
  const [{ Map: Mapa }, { AdvancedMarkerElement }] = await Promise.all([
    google.maps.importLibrary("maps") as Promise<google.maps.MapsLibrary>,
    google.maps.importLibrary("marker") as Promise<google.maps.MarkerLibrary>,
  ]);
  const mapa = new Mapa(contenedor, {
    center: centro, zoom, mapId: MAP_ID,
    cameraControl: false, zoomControl: true, streetViewControl: false, mapTypeControl: false, fullscreenControl: false, clickableIcons: false,
  });
  const pin = new AdvancedMarkerElement({ map: punto ? mapa : null, position: punto, gmpDraggable: !!alMover });
  let actual = punto;
  const avisar = (posicion: google.maps.LatLng | google.maps.LatLngAltitude | null) => {
    if (!posicion) return;
    // Según el evento, Google entrega las coordenadas como número o como función.
    const { lat, lng } = posicion instanceof google.maps.LatLng ? posicion.toJSON() : posicion;
    actual = { lat, lng };
    alMover?.(actual);
  };
  if (alMover) {
    pin.addEventListener("gmp-dragend", () => avisar(pin.position));
    mapa.addListener("click", (evento: google.maps.MapMouseEvent) => {
      pin.position = evento.latLng;
      pin.map = mapa;
      avisar(evento.latLng);
    });
  }

  return {
    mover: (nuevo) => {
      pin.map = nuevo ? mapa : null;
      const yaEstaba = !!nuevo && mismoPunto(actual, nuevo);
      actual = nuevo;
      if (!nuevo || yaEstaba) return;
      pin.position = nuevo;
      mapa.setCenter(nuevo);
      mapa.setZoom(Math.max(mapa.getZoom() ?? 0, ZOOM_PUNTO));
    },
    destruir: () => {
      google.maps.event.clearInstanceListeners(mapa);
      pin.map = null;
      contenedor.replaceChildren();
    },
  };
}

async function geocodificar(consulta: google.maps.GeocoderRequest): Promise<google.maps.GeocoderResult[]> {
  await cargarGoogle();
  const { Geocoder } = (await google.maps.importLibrary("geocoding")) as google.maps.GeocodingLibrary;
  try {
    return (await new Geocoder().geocode(consulta)).results;
  } catch (error) {
    if ((error as { code?: string }).code === "ZERO_RESULTS") return [];
    throw error;
  }
}

/** Toma de cada dato el primero disponible, en el orden en que Google lo entrega. */
export function leerDireccion(componentes: { texto: string | null; types: string[] }[], completa = "", nombre = ""): DatosDireccion {
  const dato = (...tipos: string[]) => {
    for (const tipo of tipos) {
      const componente = componentes.find(({ types }) => types.includes(tipo));
      if (componente?.texto) return componente.texto;
    }
    return "";
  };
  // Sin calle, el número no ubica nada; y Google manda «0» cuando no lo conoce.
  const numero = dato("street_number");
  const calle = dato("route") && [dato("route"), /^0*$/.test(numero) ? "" : numero].filter(Boolean).join(" ");
  const ciudad = dato("locality", "administrative_area_level_3");
  // Muchos lugares no tienen calle registrada: sirve el inicio de la dirección, salvo un código como «F2X5+8Q»
  // o un número suelto. Si tampoco hay, queda el nombre del lugar buscado.
  const inicio = completa.split(",")[0].trim();
  const respaldo = inicio.includes("+") || inicio === ciudad || !/\p{L}/u.test(inicio) ? nombre : inicio;
  return {
    direccion: [calle, dato("neighborhood", "sublocality")].filter(Boolean).join(", ") || respaldo,
    ciudad,
    departamento: buscarDepartamento(dato("administrative_area_level_1")),
  };
}

async function buscar(texto: string): Promise<Lugar[]> {
  await cargarGoogle();
  const { Place } = (await google.maps.importLibrary("places")) as google.maps.PlacesLibrary;
  // Pedir más campos, como teléfono o calificación, sube el costo de cada búsqueda.
  const { places } = await Place.searchByText({
    textQuery: texto,
    fields: ["displayName", "formattedAddress", "location", "addressComponents"],
    language: "es",
    region: "bo",
    locationRestriction: BOLIVIA,
    maxResultCount: 5,
  });
  return places.flatMap(({ displayName, formattedAddress, location, addressComponents }) => location ? [{
    nombre: [...new Set([displayName, formattedAddress])].filter(Boolean).join(" · "),
    punto: location.toJSON(),
    datos: leerDireccion((addressComponents ?? []).map(({ longText, types }) => ({ texto: longText, types })), formattedAddress ?? "", displayName ?? ""),
  }] : []);
}

async function direccionDe(punto: Punto): Promise<DatosDireccion> {
  const resultados = await geocodificar({ location: punto });
  return leerDireccion(resultados.flatMap(({ address_components }) =>
    address_components.map(({ long_name, types }) => ({ texto: long_name, types }))));
}

export const servicioGoogle: ServicioMapa = { crearLienzo, buscar, direccionDe };
