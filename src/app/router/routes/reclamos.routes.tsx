import { lazy } from "react";
import type { AppRoute } from "../route.types";

const ReclamosPage = lazy(() => import("@/features/reclamos/pages/ReclamosPage"));
const ReclamoDetallePage = lazy(() => import("@/features/reclamos/pages/ReclamoDetallePage"));
const IndicadoresReclamosPage = lazy(() => import("@/features/reclamos/pages/IndicadoresReclamosPage"));

export const reclamosRoutes: AppRoute[] = [
  { path: "reclamos", element: <ReclamosPage /> },
  { path: "reclamos/indicadores", element: <IndicadoresReclamosPage /> },
  { path: "reclamos/:id", element: <ReclamoDetallePage /> },
];
