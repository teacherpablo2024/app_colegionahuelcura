import {readCard} from './nfc.js'
const button = document.querySelector('#scan')
const result = document.querySelector('#result')
let previous, controller
button.onclick = async () => {
  if (controller) return controller.abort()
  controller = new AbortController()
  button.textContent = 'Cancelar'
  result.textContent = 'Esperando la tarjeta…'
  try {
    const card = await readCard(controller.signal)
    result.textContent = previous
      ? previous === card.id
        ? 'Dos lecturas con el mismo identificador. Puedes probar otra tarjeta.'
        : 'El identificador cambió. Si usaste la misma tarjeta, utiliza la búsqueda manual.'
      : 'Lectura correcta. Registros NDEF detectados: ' + card.records + '. Retira la tarjeta y vuelve a leerla para comparar.'
    previous = previous ? undefined : card.id
  } catch (e) {
    result.textContent = e.message
  } finally {
    controller = null
    button.textContent = previous ? 'Leer de nuevo' : 'Leer tarjeta'
  }
}
