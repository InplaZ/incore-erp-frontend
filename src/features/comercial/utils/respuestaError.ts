/** Lo que respondió el servidor al rechazar algo; undefined si no hubo respuesta. */
export function respuestaError(error: unknown) {
  return (error as { details?: { mensaje?: string; detail?: string } } | null)?.details;
}
