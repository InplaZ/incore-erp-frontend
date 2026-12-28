import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAuthStore } from "@/app/store/auth.store";
import Toast from "@/components/ui/Toast";

import type { Reclamo } from "../reclamos.types";
import ReclamoModal from "./ReclamoModal";

/** Para registrar un reclamo desde otra pantalla, con el cliente y el pedido ya elegidos. */
export default function RegistrarReclamoBoton({ cliente, pedido, className }: {
  cliente: number;
  pedido?: { id: number; numero: string };
  className: string;
}) {
  const navigate = useNavigate();
  const puede = useAuthStore((state) => state.hasPermission("add_reclamo"));
  const [abierto, setAbierto] = useState(false);
  const [registrado, setRegistrado] = useState<Reclamo | null>(null);
  if (!puede) return null;
  return (
    <>
      <button type="button" onClick={() => setAbierto(true)} className={className}>Registrar reclamo</button>
      {abierto && <ReclamoModal clienteInicial={cliente} pedidoInicial={pedido} onClose={() => setAbierto(false)} onGuardado={(reclamo) => { setAbierto(false); setRegistrado(reclamo); }} />}
      {registrado && <Toast open title={`${registrado.numero} registrado`} accion={{ texto: "Ver reclamo", onClick: () => navigate(`/reclamos/${registrado.id}`) }} onClose={() => setRegistrado(null)} />}
    </>
  );
}
