import { useEffect } from "react";
import { useOutletContext } from "react-router-dom";

export interface ContextoLayout {
  /** Contrae o abre el menú solo en la pantalla actual; null lo deja como lo tenía el usuario. */
  setMenuEnPantalla: (contraido: boolean | null) => void;
}

/** Contrae el menú lateral mientras la pantalla necesita todo el ancho. Si el usuario lo abre, se respeta; al salir vuelve a como estaba. */
export function useMenuContraido(activo: boolean) {
  const setMenuEnPantalla = useOutletContext<ContextoLayout | undefined>()?.setMenuEnPantalla;
  useEffect(() => {
    if (!activo || !setMenuEnPantalla) return;
    setMenuEnPantalla(true);
    return () => setMenuEnPantalla(null);
  }, [activo, setMenuEnPantalla]);
}
