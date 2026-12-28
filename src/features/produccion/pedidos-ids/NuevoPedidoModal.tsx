import { useNavigate } from "react-router-dom";

import { Modal } from "@/components/ui/Modal";

interface NuevoPedidoModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * En el prototipo «+ Nuevo pedido» abre un carrito local. En este proyecto el
 * backend crea los pedidos al aceptar una cotización (POST directo devuelve 405),
 * así que el botón guía al flujo comercial existente.
 */
export function NuevoPedidoModal({ open, onClose }: NuevoPedidoModalProps) {
  const navigate = useNavigate();
  const go = (path: string) => {
    onClose();
    navigate(path);
  };
  return (
    <Modal open={open} onClose={onClose} size="md">
      <div className="pid pid-modal">
        <div className="pid-modal-head">
          <div>
            <h2>Nuevo pedido</h2>
            <p>Los pedidos nacen en Comercial</p>
          </div>
        </div>
        <div className="pid-modal-body">
          <p className="pid-step">01 · Cotización aceptada</p>
          <p style={{ margin: "0 0 12px" }}>
            Un pedido se genera al aceptar una cotización en <b>Ofertas comerciales</b>. Después se confirma en
            <b> Pedidos comerciales</b>.
          </p>
          <p className="pid-step">02 · Órdenes de trabajo</p>
          <p style={{ margin: 0 }}>
            El Jefe de Producción genera las órdenes en <b>Órdenes de trabajo</b> y la ejecutiva las aprueba. Con todas
            aprobadas y los productos homologados, el pedido es oficial y aparece aquí con sus IDs.
          </p>
        </div>
        <div className="pid-modal-foot">
          <button type="button" className="pid-btn" onClick={onClose}>Cancelar</button>
          <button type="button" className="pid-btn" onClick={() => go("/pedido")}>Pedidos comerciales</button>
          <button type="button" className="pid-btn blue" onClick={() => go("/requerimientoListPage")}>Ir a Ofertas comerciales</button>
        </div>
      </div>
    </Modal>
  );
}
