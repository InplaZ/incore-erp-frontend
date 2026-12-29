import { createPortal } from "react-dom";

import Modal from "./Modal";

/** Muestra una imagen o un PDF en grande, sobre cualquier otra ventana abierta. */
export default function VisorArchivo({ url, nombre, pdf = false, onClose }: { url: string; nombre: string; pdf?: boolean; onClose: () => void }) {
  return createPortal(
    <div className="relative z-[100]">
      <Modal open onClose={onClose} size="xl" closeLabel="Cerrar vista">
        <p className="truncate px-4 py-3 pr-12 text-sm font-semibold" title={nombre}>{nombre}</p>
        {pdf
          ? <iframe src={url} title={nombre} className="h-[calc(100vh-6rem)] w-full" />
          : <img src={url} alt={nombre} className="h-[calc(100vh-6rem)] w-full bg-white object-contain" />}
      </Modal>
    </div>,
    document.body,
  );
}
