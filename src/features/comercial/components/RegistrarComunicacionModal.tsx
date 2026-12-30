import { useEffect, useState } from "react";
import { X } from "lucide-react";

import {
  useCreateComunicacion,
  useCreateDocumentoCuentaComercial,
  useCuentaComercial,
  useCotizacionVersion,
  useDocumentosCuentaComercial,
  useSolicitudComercial,
  useSolicitudesComerciales,
  useUpdateCuentaComercial,
} from "../comercial.hooks";

import type {
  DireccionComunicacion,
  DocumentoIdentidad,
  MedioComunicacion,
  TipoComunicacion,
  TipoEvidenciaAceptacion,
  MotivoRechazoCotizacion,
  ProductoCotizadoEnSolicitud,
} from "../comercial.types";

type AccionCotizacion = "ninguna" | "negociar" | "enviar" | "aceptar" | "rechazar" | "cerrar";

import { diasCreditoDeFormaPago, estaVencido, fechaIso } from "../utils/entrega";
import { errorDocumento, textoDocumento } from "../utils/datosContacto";
import { cantidadConUnidad } from "../utils/peso";
import { getClientName } from "../utils/comercial.formatters";
import { nombreLineaCotizada } from "../utils/productoSolicitado";
import { CampoComplemento, CampoDocumento } from "./CamposContacto";

const MAX_BYTES_CONTRATO = 5 * 1024 * 1024;
const CONTRATO_NUEVO = "nuevo";
const fechaCorta = (iso: string) => iso.split("-").reverse().join("/");
const claseEtiqueta = "block text-sm font-medium text-foreground";
const claseControl = "mt-1 w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm font-normal text-foreground";
const claseBloqueado = "mt-1 w-full cursor-default rounded-lg border border-border bg-muted px-3 py-2.5 text-sm font-normal text-foreground outline-none";

const cantidadDeLinea = ({ cotizacionDetalle }: ProductoCotizadoEnSolicitud) =>
  cantidadConUnidad(cotizacionDetalle.cantidad, cotizacionDetalle.unidad_comercial);

interface RegistrarComunicacionModalProps {
  open: boolean;
  onClose: () => void;
  solicitudInicial?: number;
  cotizacionVersionInicial?: number | null;
  totalActual?: number;
  monedaActual?: string;
  actividadComercialInicial?: number | null;
  accionInicial?: AccionCotizacion;
  onSuccess?: (accion: AccionCotizacion) => void;
}

export default function RegistrarComunicacionModal({
  open,
  onClose,
  solicitudInicial,
  cotizacionVersionInicial,
  totalActual,
  monedaActual,
  actividadComercialInicial,
  accionInicial = "ninguna",
  onSuccess,
}: RegistrarComunicacionModalProps) {
  const createComunicacion = useCreateComunicacion();
  const actualizarCuenta = useUpdateCuentaComercial();
  const crearDocumento = useCreateDocumentoCuentaComercial();
  const guardando = createComunicacion.isPending || actualizarCuenta.isPending || crearDocumento.isPending;
  const { data: cotizacionVersion } = useCotizacionVersion(cotizacionVersionInicial ?? 0);
  const totalCotizacion = totalActual ?? Number(cotizacionVersion?.precio_total ?? 0);
  const monedaCotizacion = monedaActual ?? (
    cotizacionVersion?.moneda === "BOB"
      ? "Bs"
      : cotizacionVersion?.moneda ?? "Bs"
  );

  const {
    data: solicitudesData,
    isLoading: solicitudesLoading,
  } = useSolicitudesComerciales();

  const solicitudes = solicitudesData ?? [];

  // ============================================================
  // SOLICITUD SELECCIONADA
  // ============================================================

  const solicitudSeleccionada = solicitudes.find(
    (solicitud) => solicitud.id === solicitudInicial,
  );

  const cuentaComercialId = solicitudSeleccionada?.cuenta_comercial ?? 0;
  const { data: cuentaCliente } = useCuentaComercial(cuentaComercialId);
  const { data: detalleSolicitud, isLoading: cargandoProductos } = useSolicitudComercial(
    open && cotizacionVersionInicial ? solicitudInicial ?? 0 : 0,
  );
  const productosOferta = (detalleSolicitud?.productosCotizados ?? []).filter(
    (linea) => linea.cotizacionVersion.id === cotizacionVersionInicial,
  );
  const { data: documentosCuenta = [], isLoading: cargandoDocumentos } = useDocumentosCuentaComercial(cuentaComercialId, false);
  const contratosCuenta = documentosCuenta.filter((documento) => documento.activo && documento.tipo === "contrato");
  const contratosVigentes = contratosCuenta.filter((documento) => !estaVencido(documento.vigencia_hasta));
  const contratosVencidos = contratosCuenta.filter((documento) => estaVencido(documento.vigencia_hasta));

  // ============================================================
  // ESTADOS DEL FORMULARIO
  // ============================================================

  const [solicitudComercial, setSolicitudComercial] = useState(
    solicitudInicial ? String(solicitudInicial) : "",
  );

  const [tipo, setTipo] =
    useState<TipoComunicacion>("llamada");

  const [medio, setMedio] =
    useState<MedioComunicacion>("telefono");

  const [direccion, setDireccion] =
    useState<DireccionComunicacion>("saliente");

  const [asunto, setAsunto] = useState("");

  const [contenido, setContenido] = useState("");
  const [motivoRechazo, setMotivoRechazo] =
    useState<MotivoRechazoCotizacion | "">("");
  const [observacionRechazo, setObservacionRechazo] = useState("");
  const [archivoEvidencia, setArchivoEvidencia] = useState<File | null>(null);
  const [errorEnvio, setErrorEnvio] = useState("");

  const [accionCotizacion, setAccionCotizacion] =
    useState<AccionCotizacion>("ninguna");
  const [codigoErp, setCodigoErp] = useState("");
  // null: todavía no se eligió; se propone el tipo que ya tenga la cuenta.
  const [tipoElegido, setTipoElegido] = useState<DocumentoIdentidad | "" | null>(null);
  const [numeroDocumento, setNumeroDocumento] = useState("");
  const [complemento, setComplemento] = useState("");
  const [tipoEvidencia, setTipoEvidencia] = useState<TipoEvidenciaAceptacion>("deposito");
  const [anticipo, setAnticipo] = useState("0");
  const [porcentajeAnticipo, setPorcentajeAnticipo] = useState("0");
  const [diasCredito, setDiasCredito] = useState("0");
  const [referenciaPago, setReferenciaPago] = useState("");
  // null: todavía no se eligió; se propone el contrato vigente del cliente.
  const [contratoElegido, setContratoElegido] = useState<string | null>(null);
  const [referenciaContrato, setReferenciaContrato] = useState("");
  const [vencimientoContrato, setVencimientoContrato] = useState("");
  const [archivoContrato, setArchivoContrato] = useState<File | null>(null);
  const [observacionesAceptacion, setObservacionesAceptacion] = useState("");
  const [confirmarAceptacion, setConfirmarAceptacion] = useState(false);

  // Cuando el modal se abre desde la oferta, la acción
  // ya viene definida y no es necesario mostrar el selector de acciones.
  const esPanelCierreInicial = accionInicial === "cerrar" || accionInicial === "rechazar";
  const esCierre = accionCotizacion === "cerrar";
  const esRechazo = accionCotizacion === "rechazar";
  const esNegociacion = accionCotizacion === "negociar";
  const muestraMotivoCierre = esCierre || esRechazo;

  // El documento solo se agrega si falta; el registrado se corrige en la ficha del cliente.
  const puedeAgregarDocumento = Boolean(cuentaCliente?.puede_editar && !cuentaCliente.numero_documento);
  const conContrato = tipoEvidencia === "contrato";
  const contratoPropuesto = cargandoDocumentos || contratosVigentes.length > 1
    ? ""
    : contratosVigentes.length === 1 ? String(contratosVigentes[0].id) : CONTRATO_NUEVO;
  const contrato = contratoElegido ?? contratoPropuesto;
  const contratoSeleccionado = contratosVigentes.find((documento) => String(documento.id) === contrato);
  const tipoDocumento = tipoElegido ?? cuentaCliente?.documento_identidad ?? "";

  // ============================================================
  // SINCRONIZAR SOLICITUD INICIAL
  // ============================================================

  useEffect(() => {
    setSolicitudComercial(
      solicitudInicial
        ? String(solicitudInicial)
        : "",
    );
  }, [solicitudInicial]);

  useEffect(() => {
    if (!open) return;
    setAccionCotizacion(accionInicial);
    setArchivoEvidencia(null);
    setErrorEnvio("");
    setMotivoRechazo("");
    setObservacionRechazo("");
    setConfirmarAceptacion(false);
    setObservacionesAceptacion("");
    setCodigoErp("");
    setTipoElegido(null);
    setNumeroDocumento("");
    setComplemento("");
    setAnticipo("0");
    setPorcentajeAnticipo("0");
    setDiasCredito("0");
    setReferenciaPago("");
    setContratoElegido(null);
    setReferenciaContrato("");
    setVencimientoContrato("");
    setArchivoContrato(null);
  }, [open, accionInicial]);

  // El crédito parte de la forma de pago acordada en la oferta.
  const formaPagoOferta = cotizacionVersion?.forma_pago;
  useEffect(() => {
    if (open) setDiasCredito(String(diasCreditoDeFormaPago(formaPagoOferta)));
  }, [open, accionInicial, formaPagoOferta]);

  // El porcentaje y el monto se calculan entre sí; al backend va el monto.
  const anticipoExcedido = totalCotizacion > 0 && Number(anticipo || 0) > totalCotizacion;
  const cambiarPorcentajeAnticipo = (valor: string) => {
    if (Number(valor) < 0) return;
    setPorcentajeAnticipo(valor);
    setAnticipo(valor === "" ? "" : (Math.round(totalCotizacion * Number(valor)) / 100).toFixed(2));
  };
  const cambiarMontoAnticipo = (valor: string) => {
    if (Number(valor) < 0) return;
    setAnticipo(valor);
    setPorcentajeAnticipo(valor === "" || !totalCotizacion ? "" : String(Number((Number(valor) / totalCotizacion * 100).toFixed(2))));
  };

  const impedirSigno = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (["-", "+", "e", "E"].includes(event.key)) event.preventDefault();
  };

  // ============================================================
  // CERRAR MODAL
  // ============================================================

  if (!open) {
    return null;
  }

  // ============================================================
  // REGISTRAR COMUNICACIÓN
  // ============================================================

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const esAceptacion = Boolean(cotizacionVersionInicial && accionCotizacion === "aceptar");
    const esRechazo = Boolean(cotizacionVersionInicial && accionCotizacion === "rechazar");
    const esCierreConMotivo = Boolean(cotizacionVersionInicial && esRechazo);

    const contenidoRegistro = esAceptacion
      ? observacionesAceptacion.trim() || `Aceptación del cliente registrada. Evidencia: ${tipoEvidencia}.`
      : esCierreConMotivo
        ? observacionRechazo.trim() || `Motivo de rechazo: ${motivoRechazo}`
        : esCierre
          ? observacionRechazo.trim() || "Oportunidad cerrada manualmente."
          : contenido.trim();

    if (
      !solicitudComercial ||
      !contenidoRegistro ||
      (esCierreConMotivo && !motivoRechazo) ||
      (esAceptacion && (!codigoErp.trim() || !confirmarAceptacion || Number(anticipo || 0) > totalCotizacion))
    ) {
      if (esAceptacion && Number(anticipo || 0) > totalCotizacion) {
        setErrorEnvio("El anticipo no puede superar el importe total de la oferta.");
      }
      return;
    }

    const agregaDocumento = esAceptacion && puedeAgregarDocumento && Boolean(numeroDocumento);
    if (agregaDocumento) {
      const errorNumero = tipoDocumento ? errorDocumento(numeroDocumento) : "Selecciona el tipo de documento del cliente.";
      if (errorNumero) {
        setErrorEnvio(errorNumero);
        return;
      }
    }
    if (esAceptacion && conContrato && !contrato) {
      setErrorEnvio("Selecciona el contrato que respalda la aceptación.");
      return;
    }
    setErrorEnvio("");

    let contratoId = esAceptacion && conContrato && contrato !== CONTRATO_NUEVO ? Number(contrato) : null;
    try {
      // El backend revisa permisos, formato y que el documento no pertenezca a otro cliente.
      if (agregaDocumento && cuentaCliente) {
        await actualizarCuenta.mutateAsync({
          id: cuentaCliente.id,
          data: {
            documento_identidad: tipoDocumento || null,
            numero_documento: numeroDocumento,
            complemento_documento: tipoDocumento === "ci" ? complemento : "",
          },
        });
      }
      if (esAceptacion && conContrato && contrato === CONTRATO_NUEVO && archivoContrato) {
        const documento = await crearDocumento.mutateAsync({
          cuenta_comercial: cuentaComercialId,
          tipo: "contrato",
          referencia: referenciaContrato.trim(),
          vigencia_hasta: vencimientoContrato,
          activo: true,
          archivo: archivoContrato,
        });
        contratoId = documento.id;
        // Si la aceptación falla, al reintentar se usa este mismo contrato y no se sube otra vez.
        setContratoElegido(String(documento.id));
      }
    } catch (error) {
      setErrorEnvio(error instanceof Error ? error.message : "No se pudieron registrar los documentos del cliente.");
      return;
    }

    try {
      const accionFinal = esNegociacion ? "negociar" : cotizacionVersionInicial ? accionCotizacion : "ninguna";
      await createComunicacion.mutateAsync({
        solicitud_comercial: Number(solicitudComercial),
        tipo,
        medio,
        direccion,
        asunto: asunto.trim() || null,
        contenido: contenidoRegistro,
        cotizacion_version_id: cotizacionVersionInicial ?? null,
        ...(esRechazo && motivoRechazo ? { motivo_rechazo: motivoRechazo } : {}),
        actividad_comercial_id: actividadComercialInicial ?? null,
        evidencia: archivoEvidencia,
        ...(esAceptacion ? {
          tipo_evidencia: tipoEvidencia,
          codigo_erp: codigoErp.trim(),
          anticipo_recibido: anticipo || "0",
          dias_credito: Number(diasCredito || 0),
          referencia_comprobante: conContrato ? "" : referenciaPago.trim(),
          documento_cuenta: contratoId,
        } : {}),
        accion_cotizacion: accionFinal,
      });

      // ========================================================
      // LIMPIAR FORMULARIO
      // ========================================================

      setSolicitudComercial(
        solicitudInicial
          ? String(solicitudInicial)
          : "",
      );

      setTipo("llamada");
      setMedio("telefono");
      setDireccion("saliente");
      setAsunto("");
      setContenido("");
      setMotivoRechazo("");
      setObservacionRechazo("");
      setAccionCotizacion("ninguna");
      setArchivoEvidencia(null);
      setErrorEnvio("");
      setCodigoErp("");
      setAnticipo("0");
      setDiasCredito("0");
      setReferenciaPago("");
      setObservacionesAceptacion("");
      setConfirmarAceptacion(false);

      onSuccess?.(accionFinal);
      onClose();
    } catch (error) {
      setErrorEnvio(error instanceof Error ? error.message : "No se pudo registrar la comunicación.");
      console.error(
        "Error al registrar comunicación:",
        error,
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-8/12 max-h-[90vh] overflow-y-auto rounded-xl border border-border bg-background shadow-xl">

        {/* ========================================================
            HEADER
        ======================================================== */}

        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              {accionCotizacion === "aceptar"
                ? "Aceptación respaldada → Generar pedido"
                : esRechazo
                  ? "Registrar rechazo del cliente"
                  : esCierre
                    ? "Cerrar oferta"
                    : "Registrar comunicación"}
            </h2>

            <p className="mt-1 text-sm text-muted-foreground">
              {accionCotizacion === "aceptar"
                ? "Completa los datos comerciales y la evidencia de aceptación del cliente."
                : esRechazo
                  ? "Registra el motivo por el que el cliente no acepta la cotización."
                  : esCierre
                    ? "Úsalo cuando la oferta ya no continúa, pero el cliente no la rechazó."
                    : "Registra una interacción con el cliente."}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={guardando}
            className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* ========================================================
            FORMULARIO
        ======================================================== */}

        <form
          onSubmit={handleSubmit}
          className="space-y-5 p-6"
        >

          {/* ======================================================
              SOLICITUD
          ====================================================== */}

          {accionCotizacion !== "aceptar" && !muestraMotivoCierre && <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">
              Solicitud comercial
            </label>

            {solicitudInicial ? (
              <div className="w-full rounded-lg border border-border bg-muted/30 px-3 py-2.5">
                <p className="text-sm font-medium text-foreground">
                  Solicitud #{solicitudInicial}
                </p>

                {solicitudSeleccionada?.descripcion && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {solicitudSeleccionada.descripcion}
                  </p>
                )}

                <p className="mt-1 text-xs text-muted-foreground">
                  Esta comunicación pertenece a esta solicitud.
                </p>
              </div>
            ) : (
              <select
                value={solicitudComercial}
                onChange={(e) =>
                  setSolicitudComercial(e.target.value)
                }
                disabled={solicitudesLoading}
                className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60"
                required
              >
                <option value="">
                  {solicitudesLoading
                    ? "Cargando solicitudes..."
                    : "Seleccionar solicitud"}
                </option>

                {solicitudes.map((solicitud) => (
                  <option
                    key={solicitud.id}
                    value={solicitud.id}
                  >
                    #{solicitud.id} —{" "}
                    {solicitud.descripcion}
                  </option>
                ))}
              </select>
            )}
          </div>}

          {/* ======================================================
              TIPO / MEDIO
          ====================================================== */}

          {accionCotizacion !== "aceptar" && !muestraMotivoCierre && <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

            {/* Tipo */}

            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">
                Tipo de comunicación
              </label>

              <select
                value={tipo}
                onChange={(e) =>
                  setTipo(
                    e.target.value as TipoComunicacion,
                  )
                }
                className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary/20"
              >
                <option value="llamada">
                  Llamada
                </option>

                <option value="correo">
                  Correo
                </option>

                <option value="mensaje">
                  Mensaje
                </option>

                <option value="reunion">
                  Reunión
                </option>

                <option value="visita">
                  Visita
                </option>

                <option value="otro">
                  Otro
                </option>
              </select>
            </div>

            {/* Medio */}

            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">
                Medio
              </label>

              <select
                value={medio}
                onChange={(e) =>
                  setMedio(
                    e.target.value as MedioComunicacion,
                  )
                }
                className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary/20"
              >
                <option value="telefono">
                  Teléfono
                </option>

                <option value="email">
                  Correo electrónico
                </option>

                <option value="whatsapp">
                  WhatsApp
                </option>

                <option value="presencial">
                  Presencial
                </option>

                <option value="videollamada">
                  Videollamada
                </option>

                <option value="otro">
                  Otro
                </option>
              </select>
            </div>
          </div>}

          {/* ======================================================
              DIRECCIÓN
          ====================================================== */}

          {accionCotizacion !== "aceptar" && !muestraMotivoCierre && <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">
              Dirección de la comunicación
            </label>

            <select
              value={direccion}
              onChange={(e) =>
                setDireccion(
                  e.target.value as DireccionComunicacion,
                )
              }
              disabled={esNegociacion}
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary/20"
            >
              <option value="saliente">
                Ejecutivo → Cliente
              </option>

              <option value="entrante">
                Cliente → Ejecutivo
              </option>
            </select>

            <p className="text-xs text-muted-foreground">
              Indica quién inició la comunicación.
            </p>
          </div>}

          {accionCotizacion !== "aceptar" && !muestraMotivoCierre && <label className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50/60 px-4 py-3 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={esNegociacion}
              onChange={(event) => {
                setAccionCotizacion(event.target.checked ? "negociar" : "ninguna");
                if (event.target.checked) setDireccion("entrante");
              }}
              className="mt-1"
            />
            <span><strong className="block">Respuesta del cliente relacionada con la negociación</strong><span className="mt-1 block text-xs text-slate-600">Márcala solo cuando el cliente responda sobre la oferta o solicite negociar. Las comunicaciones informativas no cambian el estado de la oportunidad.</span></span>
          </label>}

          {cotizacionVersionInicial && accionCotizacion !== "aceptar" && !esPanelCierreInicial && !esNegociacion && (
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">
                Acción sobre la cotización
              </label>

              <select
                value={accionCotizacion}
                onChange={(e) =>
                  setAccionCotizacion(
                    e.target.value as AccionCotizacion,
                  )
                }
                className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary/20"
              >
                <option value="ninguna">
                  Solo registrar comunicación
                </option>

                <option value="enviar">
                  Informar / enviar cotización
                </option>

                <option value="aceptar">
                  Registrar aceptación del cliente
                </option>
                <option value="rechazar">Registrar rechazo del cliente</option>
                <option value="cerrar">Cerrar oferta</option>
              </select>

              <p className="text-xs text-muted-foreground">
                Cotización versión #{cotizacionVersionInicial}
              </p>
              {accionCotizacion === "enviar" && <label className="block space-y-2 text-sm font-medium text-foreground">Adjuntar evidencia (opcional, máx. 1,5 MB)<input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={(event) => { const file = event.target.files?.[0] ?? null; if (file && file.size > 1572864) { setErrorEnvio("El comprobante no puede superar 1,5 MB."); setArchivoEvidencia(null); event.target.value = ""; return; } setErrorEnvio(""); setArchivoEvidencia(file); }} className="block w-full rounded-lg border border-input bg-background p-2 text-xs" />{archivoEvidencia && <span className="block text-xs text-muted-foreground">{archivoEvidencia.name}</span>}</label>}
            </div>
          )}

          {cotizacionVersionInicial && muestraMotivoCierre && (
            <div className="space-y-4">
              {esRechazo && <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">
                  Motivo de rechazo del cliente
                </label>
                <select
                  value={motivoRechazo}
                  onChange={(e) => setMotivoRechazo(e.target.value as MotivoRechazoCotizacion)}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary/20"
                  required
                >
                  <option value="" disabled>Selecciona un motivo</option>
                  <option value="precio">Precio</option>
                  <option value="competencia">Competencia</option>
                  <option value="plazo">Plazo</option>
                  <option value="caracteristicas">No cumple características</option>
                  <option value="cancelacion_cliente">Cancelación del cliente</option>
                  <option value="otro">Otro</option>
                </select>
              </div>}

              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">
                  Observación
                </label>
                <textarea
                  value={observacionRechazo}
                  onChange={(e) => setObservacionRechazo(e.target.value)}
                  rows={3}
                  placeholder="Agrega una observación (opcional)..."
                  className="w-full resize-y rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary/20"
                />
              </div>
            </div>
          )}

          {cotizacionVersionInicial && accionCotizacion === "aceptar" && (
            <div className="space-y-4">
              <section aria-label="Resumen de la oferta" className="rounded-xl border border-border px-4 py-3 text-sm">
                <div className="flex flex-wrap justify-between gap-x-4 gap-y-2 sm:flex-nowrap">
                  <div className="min-w-0"><p className="text-xs text-foreground/80">Cliente</p><p className="break-words font-semibold">{cuentaCliente ? getClientName(cuentaCliente) : "—"}</p></div>
                  {productosOferta.length <= 1 && <div className="min-w-0"><p className="text-xs text-foreground/80">Producto</p>{productosOferta.length ? <p className="break-words font-semibold">{nombreLineaCotizada(productosOferta[0])}</p> : <p className="text-muted-foreground">{cargandoProductos ? "Cargando…" : "No se pudo mostrar"}</p>}</div>}
                  {productosOferta.length === 1 && <div className="shrink-0"><p className="text-xs text-foreground/80">Cantidad</p><p className="font-semibold">{cantidadDeLinea(productosOferta[0])}</p></div>}
                  <div className="shrink-0"><p className="text-xs text-foreground/80">Oferta / versión</p><p className="font-semibold">OF-{String(cotizacionVersion?.cotizacion ?? "—").padStart(4, "0")} / V{cotizacionVersion?.version ?? "—"}</p></div>
                  <div className="shrink-0 sm:text-right"><p className="text-xs text-foreground/80">Total</p><p className="font-bold">{monedaCotizacion} {totalCotizacion.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p></div>
                </div>
                {productosOferta.length > 1 && <div className="mt-2 border-t border-border pt-2">
                  <p className="text-xs text-foreground/80">Productos ({productosOferta.length})</p>
                  <ol className="mt-1 grid gap-x-6 gap-y-1 sm:grid-cols-2">
                    {productosOferta.map((linea, indice) => <li key={linea.cotizacionDetalle.id}>{indice + 1}. <span className="break-words font-semibold">{nombreLineaCotizada(linea)}</span>{" "}<span className="inline-block whitespace-nowrap rounded-md bg-primary/10 px-2 font-semibold text-primary">{cantidadDeLinea(linea)}</span></li>)}
                  </ol>
                </div>}
              </section>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {puedeAgregarDocumento ? <>
                  <label className={claseEtiqueta}>Tipo de documento<select value={tipoDocumento} onChange={e => { setTipoElegido(e.target.value as DocumentoIdentidad | ""); if (e.target.value !== "ci") setComplemento(""); }} className={claseControl}><option value="">Seleccionar</option><option value="nit">NIT</option><option value="ci">CI</option><option value="ruce">RUCE</option><option value="otro">Otro</option></select></label>
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1"><CampoDocumento etiqueta="N.º documento cliente" value={numeroDocumento} onChange={setNumeroDocumento} ayuda="Opcional. Se guardará en la ficha del cliente." claseEtiqueta={claseEtiqueta} claseControl={claseControl} /></div>
                    {tipoDocumento === "ci" && <div className="w-28 shrink-0"><CampoComplemento value={complemento} onChange={setComplemento} claseEtiqueta={claseEtiqueta} claseControl={claseControl} /></div>}
                  </div>
                </> : <>
                  <label className={claseEtiqueta}>Tipo de documento<input readOnly value={cuentaCliente?.documento_identidad?.toUpperCase() ?? ""} placeholder="Sin tipo registrado" className={claseBloqueado} /></label>
                  <label className={claseEtiqueta}>N.º documento cliente<input readOnly value={textoDocumento(cuentaCliente, false)} placeholder="Sin documento registrado en la cuenta" className={claseBloqueado} /></label>
                </>}
                <label className={claseEtiqueta}>Evidencia de aceptación<select value={tipoEvidencia} onChange={e => setTipoEvidencia(e.target.value as TipoEvidenciaAceptacion)} className={claseControl}>{[["deposito", "Depósito"], ["contrato", "Contrato"], ["licitacion", "Licitación"], ["orden_compra", "Orden de compra"], ["email", "Correo"], ["whatsapp", "WhatsApp"], ["otro", "Otro"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
                <label className={claseEtiqueta}>¿Por dónde confirmó el cliente?<select value={medio} onChange={e => setMedio(e.target.value as MedioComunicacion)} className={claseControl}><option value="whatsapp">WhatsApp</option><option value="email">Correo electrónico</option><option value="telefono">Teléfono</option><option value="presencial">Presencial</option><option value="videollamada">Videollamada</option><option value="otro">Otro</option></select></label>
                {conContrato && <div className="col-span-full grid grid-cols-1 gap-3 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-2">
                  <label className={claseEtiqueta}>Contrato del cliente<select required value={contrato} disabled={cargandoDocumentos} onChange={e => setContratoElegido(e.target.value)} className={claseControl}>
                    <option value="" disabled>{cargandoDocumentos ? "Cargando contratos…" : "Selecciona un contrato"}</option>
                    {contratosVigentes.map(documento => <option key={documento.id} value={documento.id}>{documento.referencia || documento.nombre_archivo}</option>)}
                    {contratosVencidos.map(documento => <option key={documento.id} value={documento.id} disabled>{documento.referencia || documento.nombre_archivo} · Vencido el {fechaCorta(documento.vigencia_hasta ?? "")}</option>)}
                    <option value={CONTRATO_NUEVO}>+ Registrar contrato nuevo</option>
                  </select></label>
                  {contrato === CONTRATO_NUEVO ? <>
                    <label className={claseEtiqueta}>N.º o referencia del contrato<input required maxLength={200} value={referenciaContrato} onChange={e => setReferenciaContrato(e.target.value)} className={claseControl} /></label>
                    <label className={claseEtiqueta}>Contrato vigente hasta<input required type="date" min={fechaIso(new Date())} value={vencimientoContrato} onChange={e => setVencimientoContrato(e.target.value)} className={claseControl} /></label>
                    <label className={claseEtiqueta}>Archivo del contrato (PDF, PNG o JPG, máx. 5 MB)<input required type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" onChange={event => { const file = event.target.files?.[0] ?? null; const excede = Boolean(file && file.size > MAX_BYTES_CONTRATO); setErrorEnvio(excede ? "El contrato no puede superar 5 MB." : ""); setArchivoContrato(excede ? null : file); if (excede) event.target.value = ""; }} className={claseControl} /></label>
                    <p className="col-span-full text-xs text-muted-foreground">Se guardará en Documentos del cliente para usarlo en sus próximos pedidos.</p>
                  </> : <label className={claseEtiqueta}>Contrato vigente hasta<input readOnly value={contratoSeleccionado ? (contratoSeleccionado.vigencia_hasta ? fechaCorta(contratoSeleccionado.vigencia_hasta) : "Sin fecha de vencimiento") : ""} className={claseBloqueado} /></label>}
                  {!contratosVigentes.length && contratosVencidos.length > 0 && <p role="status" className="col-span-full rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">Este cliente no tiene un contrato vigente: el último venció el {fechaCorta(contratosVencidos.map(documento => documento.vigencia_hasta ?? "").sort().at(-1) ?? "")}. Registra el renovado o elige otra evidencia.</p>}
                </div>}
                <label className={claseEtiqueta}>Código ERP (obligatorio)<input required value={codigoErp} onChange={e => setCodigoErp(e.target.value)} className={claseControl} /></label>
                <label className={claseEtiqueta}>Días de crédito{formaPagoOferta ? ` (oferta: ${formaPagoOferta})` : ""}<input type="number" min="0" value={diasCredito} onChange={e => setDiasCredito(e.target.value)} className={claseControl} /></label>
                <div>
                  <div className="flex items-start gap-3">
                    <label className={`${claseEtiqueta} w-28 shrink-0`}>Anticipo (%)<input type="number" min="0" step="0.01" disabled={!totalCotizacion} value={porcentajeAnticipo} aria-invalid={anticipoExcedido} onKeyDown={impedirSigno} onChange={e => cambiarPorcentajeAnticipo(e.target.value)} onFocus={e => e.target.select()} className={claseControl} /></label>
                    <label className={`${claseEtiqueta} min-w-0 flex-1`}>Anticipo recibido ({monedaCotizacion})<input type="number" min="0" step="0.01" value={anticipo} aria-invalid={anticipoExcedido} onKeyDown={impedirSigno} onChange={e => cambiarMontoAnticipo(e.target.value)} onFocus={e => e.target.select()} className={claseControl} /></label>
                  </div>
                  {anticipoExcedido && <p role="alert" className="mt-1 text-xs text-destructive">No puede ser mayor que el total de la oferta: {monedaCotizacion} {totalCotizacion.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.</p>}
                </div>
                {!conContrato && <label className={claseEtiqueta}>Referencia de comprobante<input value={referenciaPago} onChange={e => setReferenciaPago(e.target.value)} className={claseControl} /></label>}
                <label className={`${claseEtiqueta} ${conContrato ? "" : "col-span-full"}`}>{conContrato ? "Otro respaldo, opcional (máx. 1,5 MB)" : "Adjuntar comprobante / captura (máx. 1,5 MB)"}<input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={event => { const file = event.target.files?.[0] ?? null; if (file && file.size > 1572864) { setErrorEnvio("El comprobante no puede superar 1,5 MB."); setArchivoEvidencia(null); event.target.value = ""; return; } setErrorEnvio(""); setArchivoEvidencia(file); }} className={claseControl} /></label>
              </div>
              <div className="rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm">Anticipo: {totalCotizacion ? (Number(anticipo || 0) / totalCotizacion * 100).toFixed(2) : "0.00"}% del importe total · Saldo: {monedaCotizacion} {Math.max(0, totalCotizacion - Number(anticipo || 0)).toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
              <label className={claseEtiqueta}>Observaciones (opcional)<textarea value={observacionesAceptacion} onChange={e => setObservacionesAceptacion(e.target.value)} rows={3} placeholder="Ej. Confirmó por WhatsApp; pagará el saldo contra entrega." className={claseControl} /></label>
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmarAceptacion} onChange={e => setConfirmarAceptacion(e.target.checked)} className="mt-1" /><span>Verifiqué la aceptación y autorizo registrar la aceptación y crear el pedido.</span></label>
            </div>
          )}

          {/* ======================================================
              ASUNTO
          ====================================================== */}

          {accionCotizacion !== "aceptar" && !muestraMotivoCierre && <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">
              Asunto
            </label>
            <input
              type="text"
              value={asunto}
              onChange={(e) =>
                setAsunto(e.target.value)
              }
              placeholder="Ej. Confirmación de medidas"
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary/20"
            />
          </div>}

          {/* ======================================================
              CONTENIDO
          ====================================================== */}

          {accionCotizacion !== "aceptar" && !muestraMotivoCierre && <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">
              Contenido
            </label>

            <textarea
              value={contenido}
              onChange={(e) =>
                setContenido(e.target.value)
              }
              placeholder="Describe lo conversado con el cliente..."
              rows={5}
              className="w-full resize-none rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary/20"
              required
            />
          </div>}

          {/* ======================================================
              ERROR
          ====================================================== */}

          {(createComunicacion.isError || errorEnvio) && (
            <div className="rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-3">
              <p className="text-sm text-destructive">
                {errorEnvio || "No se pudo registrar la comunicación. Verifica los datos e inténtalo nuevamente."}
              </p>
            </div>
          )}

          {/* ======================================================
              BOTONES
          ====================================================== */}

          <div className="flex justify-end gap-3 border-t border-border pt-4">

            <button
              type="button"
              onClick={onClose}
              disabled={guardando}
              className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={
                guardando ||
                !solicitudComercial ||
                (accionCotizacion === "aceptar"
                  ? !codigoErp.trim() || !confirmarAceptacion
                  : muestraMotivoCierre
                    ? esRechazo && !motivoRechazo
                    : !contenido.trim())
              }
              className="rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {guardando
                ? "Guardando..."
                : accionCotizacion === "aceptar"
                  ? "Registrar aceptación y generar pedido"
                  : esRechazo
                    ? "Registrar rechazo"
                    : esCierre
                      ? "Cerrar oferta"
                      : esNegociacion
                        ? "Registrar respuesta de negociación"
                        : "Registrar comunicación"}
            </button>

          </div>
        </form>
      </div>
    </div>
  );
}
