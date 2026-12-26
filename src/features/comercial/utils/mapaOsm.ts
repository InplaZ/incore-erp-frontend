import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ZOOM_PUNTO, buscarDepartamento, mismoPunto, type DatosDireccion, type Lienzo, type Lugar, type OpcionesLienzo, type Punto, type ServicioMapa } from "./mapa";

/*
 * Las imágenes y el buscador se pueden cambiar de proveedor desde .env.
 * El buscador queda apagado hasta definir VITE_GEOCODIFICADOR_URL. Si se usa el público de
 * OpenStreetMap hay que cumplir https://operations.osmfoundation.org/policies/nominatim/:
 * una consulta por segundo entre todos los usuarios y nada de sugerencias al escribir.
 */
const TILES_URL = import.meta.env.VITE_MAPA_TILES_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATRIBUCION = import.meta.env.VITE_MAPA_ATRIBUCION || '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>';
const GEOCODIFICADOR = import.meta.env.VITE_GEOCODIFICADOR_URL?.replace(/\/$/, "");

const PIN = L.divIcon({
  className: "",
  iconSize: [32, 40],
  iconAnchor: [16, 39],
  html: '<svg width="32" height="40" viewBox="0 0 32 40" aria-hidden="true"><path d="M16 39C16 39 30 25 30 15A14 14 0 0 0 2 15C2 25 16 39 16 39Z" fill="#dc2626" stroke="#fff" stroke-width="2"/><circle cx="16" cy="15" r="5" fill="#fff"/></svg>',
});

async function crearLienzo(contenedor: HTMLElement, { centro, zoom, punto, alMover }: OpcionesLienzo): Promise<Lienzo> {
  // La rueda del mouse mueve la página hasta que se hace clic en el mapa.
  const mapa = L.map(contenedor, { scrollWheelZoom: false }).setView([centro.lat, centro.lng], zoom);
  mapa.attributionControl.setPrefix(false);
  mapa.on("focus", () => mapa.scrollWheelZoom.enable());
  mapa.on("blur", () => mapa.scrollWheelZoom.disable());
  L.tileLayer(TILES_URL, { attribution: ATRIBUCION, maxZoom: 19 }).addTo(mapa);

  let pin: L.Marker | null = null;
  const poner = (nuevo: Punto) => {
    if (pin) {
      pin.setLatLng([nuevo.lat, nuevo.lng]);
      return;
    }
    pin = L.marker([nuevo.lat, nuevo.lng], { icon: PIN, draggable: !!alMover, title: alMover ? "Arrastra para ajustar" : "" }).addTo(mapa);
    pin.on("dragend", () => {
      const { lat, lng } = pin!.getLatLng().wrap();
      alMover?.({ lat, lng });
    });
  };
  if (punto) poner(punto);
  if (alMover) {
    mapa.on("click", ({ latlng }) => {
      const { lat, lng } = latlng.wrap();
      poner({ lat, lng });
      alMover({ lat, lng });
    });
  }

  return {
    mover: (nuevo) => {
      if (!nuevo) {
        pin?.remove();
        pin = null;
        return;
      }
      if (mismoPunto(pin && pin.getLatLng().wrap(), nuevo)) return;
      poner(nuevo);
      mapa.setView([nuevo.lat, nuevo.lng], Math.max(mapa.getZoom(), ZOOM_PUNTO));
    },
    destruir: () => mapa.remove(),
  };
}

const recientes = new Map<string, unknown>();
let turno: Promise<unknown> = Promise.resolve();

/** Consultas de a una, separadas por un segundo, y sin repetir las ya hechas. */
function consultar<T>(ruta: string, parametros: Record<string, string>): Promise<T> {
  const url = `${GEOCODIFICADOR}/${ruta}?${new URLSearchParams({ format: "jsonv2", addressdetails: "1", "accept-language": "es", ...parametros })}`;
  if (recientes.has(url)) return Promise.resolve(recientes.get(url) as T);
  const consulta = turno.then(async () => {
    const respuesta = await fetch(url);
    if (!respuesta.ok) throw new Error(`El buscador respondió ${respuesta.status}`);
    const datos = (await respuesta.json()) as T;
    recientes.set(url, datos);
    return datos;
  });
  turno = consulta.catch(() => undefined).then(() => new Promise((listo) => setTimeout(listo, 1100)));
  return consulta;
}

function leerDireccion(address: Record<string, string> = {}): DatosDireccion {
  const calle = [address.road, address.house_number].filter(Boolean).join(" ");
  return {
    direccion: [calle, address.neighbourhood || address.suburb].filter(Boolean).join(", "),
    ciudad: address.city || address.town || address.village || address.municipality || "",
    departamento: buscarDepartamento(address.state),
  };
}

async function buscar(texto: string): Promise<Lugar[]> {
  const lugares = await consultar<{ display_name: string; lat: string; lon: string; address?: Record<string, string> }[]>("search", { q: texto, countrycodes: "bo", limit: "5" });
  return lugares.map((lugar) => ({
    nombre: lugar.display_name,
    punto: { lat: Number(lugar.lat), lng: Number(lugar.lon) },
    datos: leerDireccion(lugar.address),
  }));
}

async function direccionDe({ lat, lng }: Punto): Promise<DatosDireccion> {
  const { address } = await consultar<{ address?: Record<string, string> }>("reverse", { lat: lat.toFixed(6), lon: lng.toFixed(6), zoom: "18" });
  return leerDireccion(address);
}

export const servicioOsm: ServicioMapa = {
  crearLienzo,
  buscar: GEOCODIFICADOR ? buscar : null,
  direccionDe: GEOCODIFICADOR ? direccionDe : null,
};
