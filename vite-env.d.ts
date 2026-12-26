/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string;
  /** Con esta clave el mapa usa Google Maps; sin ella, OpenStreetMap. */
  readonly VITE_GOOGLE_MAPS_API_KEY?: string;
  readonly VITE_GOOGLE_MAPS_MAP_ID?: string;
  /** OpenStreetMap: buscador compatible con Nominatim. Sin él solo se marca el pin a mano. */
  readonly VITE_GEOCODIFICADOR_URL?: string;
  /** OpenStreetMap: imágenes de otro proveedor y su texto de créditos. */
  readonly VITE_MAPA_TILES_URL?: string;
  readonly VITE_MAPA_ATRIBUCION?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
