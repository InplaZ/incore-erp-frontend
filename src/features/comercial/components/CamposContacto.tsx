import { useId, useState, type ReactNode } from "react";
import {
  MAX_COMPLEMENTO,
  MAX_DIGITOS_DOCUMENTO,
  OTRO_PAIS,
  PAISES_TELEFONO,
  buscarPais,
  cantidadNumeros,
  errorCorreo,
  errorDocumento,
  errorTelefono,
  separarTelefono,
  soloDigitos,
  unirTelefono,
} from "../utils/datosContacto";

interface CampoProps {
  etiqueta: string;
  value: string;
  onChange: (valor: string) => void;
  /** Valor guardado: mientras no cambie, no se marca como error. */
  original?: string;
  claseEtiqueta: string;
  claseControl: string;
}

const SEPARADORES = /^[\d\s().+-]*$/;

function Marco({ id, etiqueta, claseEtiqueta, error, ayuda, children }: {
  id: string; etiqueta: string; claseEtiqueta: string; error: string; ayuda?: string; children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className={claseEtiqueta}>{etiqueta}</label>
      {children}
      {error
        ? <p id={`${id}-nota`} role="alert" className="mt-1 text-xs text-destructive">{error}</p>
        : ayuda && <p id={`${id}-nota`} className="mt-1 text-[11px] text-muted-foreground">{ayuda}</p>}
    </div>
  );
}

export function CampoDocumento({ etiqueta, value, onChange, original, claseEtiqueta, claseControl, ayuda = `Hasta ${MAX_DIGITOS_DOCUMENTO} números.` }: CampoProps & { ayuda?: string }) {
  const id = useId();
  const [aviso, setAviso] = useState("");
  const error = aviso || (value !== original ? errorDocumento(value) : "");

  const cambiar = (texto: string) => {
    if (!SEPARADORES.test(texto) && texto.length >= value.length) {
      setAviso("Solo se permiten números.");
      return;
    }
    const digitos = soloDigitos(texto);
    // No se recorta: un número pegado a medias pasaría por válido.
    if (digitos.length > MAX_DIGITOS_DOCUMENTO && digitos.length >= soloDigitos(value).length) {
      setAviso(`Máximo ${MAX_DIGITOS_DOCUMENTO} números. No se agregó lo que sobrepasa.`);
      return;
    }
    setAviso("");
    onChange(digitos);
  };

  return (
    <Marco id={id} etiqueta={etiqueta} claseEtiqueta={claseEtiqueta} error={error} ayuda={ayuda}>
      <input id={id} inputMode="numeric" autoComplete="off" className={claseControl} value={value} aria-invalid={!!error} aria-describedby={`${id}-nota`} onChange={(e) => cambiar(e.target.value)} />
    </Marco>
  );
}

export function CampoComplemento({ value, onChange, claseEtiqueta, claseControl }: Omit<CampoProps, "etiqueta" | "original">) {
  const id = useId();
  return (
    <Marco id={id} etiqueta="Complemento" claseEtiqueta={claseEtiqueta} error="" ayuda="Opcional. Ej. 1B">
      <input id={id} autoComplete="off" maxLength={MAX_COMPLEMENTO} className={claseControl} value={value} aria-describedby={`${id}-nota`} onChange={(e) => onChange(e.target.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase())} />
    </Marco>
  );
}

export function CampoTelefono({ etiqueta, value, onChange, original, claseEtiqueta, claseControl }: CampoProps) {
  const id = useId();
  const [aviso, setAviso] = useState("");
  const [revisar, setRevisar] = useState(false);
  const [elegido, setElegido] = useState(() => separarTelefono(value).pais.codigo);

  // Sin número todavía, o con el código escrito a mano, manda lo que eligió el usuario.
  const escribeCodigo = elegido === OTRO_PAIS.codigo && /^\+\d+$/.test(value);
  const partes = separarTelefono(value);
  const pais = !value || escribeCodigo ? buscarPais(elegido) : partes.pais;
  const numero = escribeCodigo ? soloDigitos(value) : partes.numero;
  const error = aviso || (revisar && value !== original ? errorTelefono(value) : "");

  const cambiarNumero = (texto: string) => {
    if (!SEPARADORES.test(texto) && texto.length >= numero.length) {
      setAviso("Solo se permiten números.");
      return;
    }
    let destino = pais;
    let digitos = soloDigitos(texto);
    // Número pegado con su código, por ejemplo «+56 9 1234 5678».
    if (texto.trim().startsWith("+") && digitos.length >= OTRO_PAIS.min) {
      const pegado = separarTelefono(texto);
      destino = pegado.pais;
      digitos = pegado.numero;
    }
    if (digitos.length > destino.max && digitos.length >= soloDigitos(numero).length) {
      setAviso(`${destino.nombre}: máximo ${destino.max} números. No se agregó lo que sobrepasa.`);
      return;
    }
    setAviso("");
    setElegido(destino.codigo);
    onChange(unirTelefono(destino, digitos));
  };

  const cambiarPais = (codigo: string) => {
    setAviso("");
    setRevisar(true);
    setElegido(codigo);
    onChange(unirTelefono(buscarPais(codigo), numero));
  };

  return (
    <Marco
      id={id}
      etiqueta={etiqueta}
      claseEtiqueta={claseEtiqueta}
      error={error}
      ayuda={pais.codigo === OTRO_PAIS.codigo ? "Escribe el código de país y el número." : `${pais.nombre}: ${cantidadNumeros(pais)} números.`}
    >
      <div className="flex gap-2">
        <div className="w-32 shrink-0">
          <select aria-label={`Código de país, ${etiqueta.toLowerCase()}`} className={claseControl} value={pais.codigo} onChange={(e) => cambiarPais(e.target.value)}>
            {PAISES_TELEFONO.map((item) => <option key={item.codigo} value={item.codigo}>+{item.codigo} {item.nombre}</option>)}
            <option value={OTRO_PAIS.codigo}>{OTRO_PAIS.nombre}</option>
          </select>
        </div>
        <div className="min-w-0 flex-1">
          <input id={id} type="tel" className={claseControl} value={numero} aria-invalid={!!error} aria-describedby={`${id}-nota`} onChange={(e) => cambiarNumero(e.target.value)} onBlur={() => setRevisar(true)} />
        </div>
      </div>
    </Marco>
  );
}

export function CampoCorreo({ etiqueta, value, onChange, original, claseEtiqueta, claseControl }: CampoProps) {
  const id = useId();
  const [revisar, setRevisar] = useState(false);
  const error = revisar && value !== original ? errorCorreo(value) : "";
  return (
    <Marco id={id} etiqueta={etiqueta} claseEtiqueta={claseEtiqueta} error={error}>
      <input id={id} type="email" maxLength={254} placeholder="nombre@empresa.com" className={claseControl} value={value} aria-invalid={!!error} aria-describedby={`${id}-nota`} onChange={(e) => onChange(e.target.value)} onBlur={() => setRevisar(true)} />
    </Marco>
  );
}
