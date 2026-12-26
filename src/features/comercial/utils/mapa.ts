import type { DepartamentoBolivia } from "../comercial.types";

/**
 * Mapa de ubicaciones. Con VITE_GOOGLE_MAPS_API_KEY usa Google Maps; sin ella, OpenStreetMap.
 * Los formularios solo conocen esta interfaz, así que no cambian al cambiar de proveedor.
 */
export interface Punto {
  lat: number;
  lng: number;
}

export interface DatosDireccion {
  direccion: string;
  ciudad: string;
  departamento: DepartamentoBolivia | "";
}

export interface Lugar {
  nombre: string;
  punto: Punto;
  /** Dirección que ya vino con el resultado; evita otra consulta. */
  datos?: DatosDireccion;
}

export interface OpcionesLienzo {
  centro: Punto;
  zoom: number;
  punto: Punto | null;
  /** Sin esta función el mapa es solo de consulta. */
  alMover?: (punto: Punto) => void;
}

export interface Lienzo {
  mover: (punto: Punto | null) => void;
  destruir: () => void;
}

export interface ServicioMapa {
  crearLienzo: (contenedor: HTMLElement, opciones: OpcionesLienzo) => Promise<Lienzo>;
  /** null cuando la búsqueda de direcciones no está configurada. */
  buscar: ((texto: string) => Promise<Lugar[]>) | null;
  direccionDe: ((punto: Punto) => Promise<DatosDireccion>) | null;
}

export const ZOOM_PUNTO = 17;

/** Código, nombre y capital, que sirve para centrar el mapa. */
export const DEPARTAMENTOS: { codigo: DepartamentoBolivia; nombre: string; capital: Punto }[] = [
  { codigo: "LP", nombre: "La Paz", capital: { lat: -16.4957, lng: -68.1335 } },
  { codigo: "CB", nombre: "Cochabamba", capital: { lat: -17.3935, lng: -66.157 } },
  { codigo: "SC", nombre: "Santa Cruz", capital: { lat: -17.7833, lng: -63.1821 } },
  { codigo: "OR", nombre: "Oruro", capital: { lat: -17.9667, lng: -67.1167 } },
  { codigo: "PT", nombre: "Potosí", capital: { lat: -19.5836, lng: -65.7531 } },
  { codigo: "CH", nombre: "Chuquisaca", capital: { lat: -19.0333, lng: -65.2627 } },
  { codigo: "TJ", nombre: "Tarija", capital: { lat: -21.5355, lng: -64.7296 } },
  { codigo: "BN", nombre: "Beni", capital: { lat: -14.8333, lng: -64.9 } },
  { codigo: "PD", nombre: "Pando", capital: { lat: -11.0267, lng: -68.7692 } },
];

/** Ciudades para sugerir al escribir. No limita: se puede registrar cualquier otra. */
export const CIUDADES: { nombre: string; departamento: DepartamentoBolivia }[] = (Object.entries({
  LP: ["La Paz", "El Alto", "Viacha", "Achocalla", "Achacachi", "Caranavi", "Copacabana", "Coroico", "Patacamaya"],
  CB: ["Cochabamba", "Quillacollo", "Sacaba", "Tiquipaya", "Colcapirhua", "Vinto", "Sipe Sipe", "Punata", "Cliza", "Villa Tunari", "Chimoré", "Shinahota", "Ivirgarzama"],
  SC: ["Santa Cruz de la Sierra", "Montero", "Warnes", "La Guardia", "Cotoca", "El Torno", "Camiri", "Mineros", "Yapacaní", "San Julián", "Puerto Suárez", "Puerto Quijarro", "San Ignacio de Velasco", "San José de Chiquitos", "Roboré", "Vallegrande"],
  OR: ["Oruro", "Huanuni", "Challapata", "Caracollo"],
  PT: ["Potosí", "Llallagua", "Uyuni", "Tupiza", "Villazón"],
  CH: ["Sucre", "Monteagudo", "Camargo"],
  TJ: ["Tarija", "Yacuiba", "Villamontes", "Bermejo"],
  BN: ["Trinidad", "Riberalta", "Guayaramerín", "San Borja", "Rurrenabaque", "Santa Ana del Yacuma", "San Ignacio de Moxos"],
  PD: ["Cobija"],
}) as [DepartamentoBolivia, string[]][]).flatMap(([departamento, nombres]) => nombres.map((nombre) => ({ nombre, departamento })));

const BOLIVIA = { centro: { lat: -16.7, lng: -64.9 }, zoom: 5 };

let servicio: Promise<ServicioMapa> | null = null;

/** El código del mapa se descarga recién cuando alguien lo abre. */
export function cargarServicioMapa(): Promise<ServicioMapa> {
  servicio ??= (import.meta.env.VITE_GOOGLE_MAPS_API_KEY
    ? import("./mapaGoogle").then((modulo) => modulo.servicioGoogle)
    : import("./mapaOsm").then((modulo) => modulo.servicioOsm)
  ).catch((error) => {
    servicio = null;
    throw error;
  });
  return servicio;
}

export function vistaInicial(punto: Punto | null, departamento: DepartamentoBolivia | "") {
  if (punto) return { centro: punto, zoom: ZOOM_PUNTO };
  const elegido = DEPARTAMENTOS.find(({ codigo }) => codigo === departamento);
  return elegido ? { centro: elegido.capital, zoom: 12 } : BOLIVIA;
}

export function aPunto(latitud: string | null | undefined, longitud: string | null | undefined): Punto | null {
  if (!latitud || !longitud) return null;
  const punto = { lat: Number(latitud), lng: Number(longitud) };
  return esValido(punto) ? punto : null;
}

const esValido = ({ lat, lng }: Punto) => Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

/** El backend guarda 6 decimales, unos 10 cm. */
export const aCoordenadas = ({ lat, lng }: Punto) => ({ latitud: lat.toFixed(6), longitud: lng.toFixed(6) });

export const enlaceGoogleMaps = ({ lat, lng }: Punto) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

/** Acepta «-16.5, -68.15» o el enlace largo de Google Maps, como el que llega por WhatsApp. */
export function leerCoordenadas(texto: string): Punto | null {
  const limpio = texto.trim().replace(/%2C/gi, ",");
  const numero = "(-?\\d{1,3}(?:\\.\\d+)?)";
  const formatos = [
    `!3d${numero}!4d${numero}`,
    `[?&](?:q|query|ll|destination)=(?:loc:)?${numero},(?:\\+|%20|\\s)*${numero}`,
    `@${numero},${numero}`,
    `^\\(?${numero}\\s*[,;\\s]\\s*${numero}\\)?$`,
  ];
  for (const formato of formatos) {
    const partes = new RegExp(formato).exec(limpio);
    const punto = partes && { lat: Number(partes[1]), lng: Number(partes[2]) };
    if (punto && esValido(punto)) return punto;
  }
  return null;
}

/** Distingue un pin puesto con el mouse, que no debe mover la vista, de uno buscado o pegado. */
export const mismoPunto = (uno: Punto | null, otro: Punto) =>
  !!uno && Math.abs(uno.lat - otro.lat) < 2e-6 && Math.abs(uno.lng - otro.lng) < 2e-6;

/** Hasta unos 300 metros: la calle puede cambiar, pero la zona y la ciudad siguen sirviendo. */
export const estaCerca = (uno: Punto, otro: Punto) =>
  Math.hypot(uno.lat - otro.lat, (uno.lng - otro.lng) * Math.cos((uno.lat * Math.PI) / 180)) * 111_000 < 300;

const simplificar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** «Departamento de Potosí» o «Potosí» → PT. */
export function buscarDepartamento(nombre: string | undefined): DepartamentoBolivia | "" {
  if (!nombre) return "";
  return DEPARTAMENTOS.find((item) => simplificar(nombre).includes(simplificar(item.nombre)))?.codigo ?? "";
}

/** «el alto» → LP. Vacío si la ciudad no está en la lista. */
export function departamentoDeCiudad(ciudad: string): DepartamentoBolivia | "" {
  const buscada = simplificar(ciudad.trim());
  if (!buscada) return "";
  return CIUDADES.find(({ nombre }) => simplificar(nombre) === buscada)?.departamento
    ?? DEPARTAMENTOS.find(({ nombre }) => simplificar(nombre) === buscada)?.codigo
    ?? "";
}
