// Solo lectura. Un identificador sirve para buscar, nunca para autenticar.
export function readCard(signal, timeout = 20000) {
  if (!window.isSecureContext || location.protocol === 'file:') {
    throw Error('Abre la prueba desde un sitio HTTPS en Chrome para Android.')
  }
  if (!window.NDEFReader) throw Error('Web NFC no está disponible. Prueba Chrome en Android o usa la búsqueda manual.')
  const reader = new NDEFReader()
  const control = new AbortController()
  return new Promise((resolve, reject) => {
    function cancel() { finish(null, 'Lectura cancelada.') }
    function finish(value, error) {
      clearTimeout(timer)
      signal.removeEventListener('abort', cancel)
      reader.onreading = reader.onreadingerror = null
      control.abort()
      if (error) reject(Error(error))
      else resolve(value)
    }
    const timer = setTimeout(() => finish(null, 'Sin lectura. Revisa NFC, desbloquea el teléfono y acerca una sola tarjeta a la parte trasera.'), timeout)
    if (signal.aborted) return cancel()
    signal.addEventListener('abort', cancel, {once:true})
    reader.onreadingerror = () => finish(null, 'No se pudo leer NDEF. Prueba otra posición o verifica el modelo de tarjeta.')
    reader.onreading = ({serialNumber, message}) => {
      const id = (serialNumber || '').toLowerCase().replace(/[:-]/g,'')
      if (!/^(?:[0-9a-f]{2}){3,32}$/.test(id)) {
        return finish(null, 'Tarjeta detectada sin número de serie utilizable. Usa la búsqueda manual.')
      }
      finish({id, records:message.records.length})
    }
    reader.scan({signal:control.signal}).catch(e => {
      if (!control.signal.aborted) finish(null, e.name === 'NotAllowedError'
        ? 'Permiso denegado. Habilita NFC en los permisos del sitio.'
        : 'No se pudo iniciar la lectura. Revisa NFC y los permisos de Chrome.')
    })
  })
}
