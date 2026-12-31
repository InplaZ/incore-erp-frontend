import { useState } from "react";

import { CATEGORIA } from "@/app/config/categorias";
import { cn } from "@/utils";

import Cotizar from "./components/Cotizar";
import PreciosCostos from "./components/PreciosCostos";

const PESTANAS = [["cotizar", "Cotizar"], ["precios", "Precios y costos"]] as const;

export default function CotizadorPage() {
  const [pestana, setPestana] = useState<(typeof PESTANAS)[number][0]>("cotizar");
  return (
    <div className={cn(CATEGORIA.comercial, "space-y-5")}>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Cotizador</h1>
          <p className="text-sm text-muted-foreground">Escribe la medida: te dice si se puede y cuánto cuesta.</p>
        </div>
        <div role="group" aria-label="Vista" className="flex gap-1 rounded-xl bg-muted p-1">
          {PESTANAS.map(([clave, texto]) => (
            <button key={clave} type="button" aria-pressed={pestana === clave} onClick={() => setPestana(clave)} className={cn("min-h-10 rounded-lg px-4 text-sm font-semibold", pestana === clave ? "bg-card text-foreground shadow-sm dark:bg-background" : "text-muted-foreground hover:text-foreground")}>{texto}</button>
          ))}
        </div>
      </header>
      {/* Mirar los precios no borra lo que se estaba cotizando. */}
      <div hidden={pestana !== "cotizar"}><Cotizar /></div>
      {pestana === "precios" && <PreciosCostos />}
    </div>
  );
}
