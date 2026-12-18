# profepablo_stem

Idea original de EduPuntos.

## Pruebas web privadas en GitHub Codespaces

1. En [Codespaces](https://github.com/codespaces) reanuda el entorno de app_colegionahuelcura. Crear otro genera una base separada. La configuración de .devcontainer arranca el servidor automáticamente. Mantén privado el puerto 3210.
2. En la pestaña Ports o Puertos abre la dirección HTTPS del puerto 3210 en otra pestaña. En el primer inicio abre data/instalacion.txt en el explorador del editor, copia el código y configura tu contraseña. No compartas ese archivo. El código cambia al reiniciar y se elimina al crear el docente. El registro técnico está en data/servidor.log.
3. Abre la misma dirección en Chrome del A54 con la cuenta de GitHub propietaria. Usa datos ficticios. Prueba el rol de consulta cerrando primero la sesión docente en la aplicación. No prestes la cuenta de GitHub. El puerto privado requiere GitHub incluso para consulta.
4. Ejecuta node --test test.mjs para probar con datos temporales. Para respaldar ejecuta node backup.mjs y descarga la copia de backups a almacenamiento protegido fuera de Codespaces. Detén el entorno al finalizar para limitar el consumo. Al eliminar o caducar el entorno se pierde la base. No es alojamiento permanente.

La [portada pública](https://teacherpablo2024.github.io/app_colegionahuelcura/) mantiene la simulación y la prueba NFC. No expone el panel privado. La versión de Windows usa otra base sin sincronización.

Para instalar el panel desde GitHub descarga el repositorio completo con **Code → Download ZIP** y extráelo a una carpeta nueva. Conserva la carpeta public junto a server.mjs. El servidor usa public/index.html y la base SQLite local. Descarga una copia nueva para probar actualizaciones, nunca reemplaces la carpeta data de un equipo en uso. Los archivos web sueltos de la primera carga en la raíz son anteriores a la restauración de public.

Piloto local para un docente. Necesita el servidor activo. No hay sincronización en la nube ni operaciones sin conexión. Usa datos ficticios hasta validar el teléfono, los respaldos y las condiciones de uso del colegio.

## Primer inicio en Windows

1. Abre la carpeta del proyecto y haz doble clic en **Iniciar.cmd**. El iniciador busca Node en la instalación de Codex de esta PC y luego en el PATH. En otra máquina instala Node.js 24 LTS desde https://nodejs.org/ si hace falta. Se probó con 24.22.3. No requiere npm ni cuentas externas.
2. También puedes abrir PowerShell en la carpeta y ejecutar `node server.mjs`. Deja la consola abierta y visita http://localhost:3210 en Chrome de la PC. Si Node no está en el PATH, en PowerShell puedes usar `& "$env:USERPROFILE\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" server.mjs`.
3. Copia el código de instalación que aparece en esa consola. Elige una contraseña única de 12 caracteres o más. El código solo funciona antes de crear el docente y cambia si reinicias antes de terminar. No hay recuperación de contraseña por correo. Guarda tu contraseña en un gestor.
4. Agrega un estudiante ficticio. Pulsa **Estudiantes** para volver a la lista. Usa **Categorías** y **Premios** para personalizar el catálogo inicial de ejemplo.
5. Para que alguien consulte su progreso genera un código desde su perfil, cópialo en privado y cierra la sesión docente. En **Soy estudiante** se ingresa ese código. Es reutilizable hasta revocarlo o reemplazarlo. Las sesiones duran 10 minutos para consulta y 2 horas para el docente. Evita prestar el teléfono con la sesión docente abierta.
6. Pulsa **Salir** y detén el servidor con Ctrl+C. Vuelve a iniciar desde la misma carpeta para conservar los datos. Las sesiones se eliminan al reiniciar.

## Prueba con Samsung Galaxy A54

Una tarjeta de 13,56 MHz puede carecer de NDEF o de un identificador estable. Web NFC requiere un entorno seguro, Chrome Android compatible, permiso, pantalla desbloqueada y NFC activo. La app solo lee, no formatea ni graba tarjetas. El número de serie se utiliza para buscar y se almacena como resumen SHA-256. Puede ser copiable y nunca autoriza un acceso.

### Prueba local por USB sin publicar

1. Inicia el servidor. Usa un cable de datos y una PC de confianza. En el teléfono activa las opciones de desarrollador y depuración USB solo durante la prueba. Autoriza únicamente esta PC.
2. En Chrome de la PC abre `chrome://inspect/#devices`. Habilita **Discover USB devices**. En **Port forwarding** agrega el puerto del dispositivo `3210` y destino `localhost:3210`. Activa **Enable port forwarding** y confirma.
3. Con el teléfono conectado abre http://localhost:3210/prueba.html en Chrome del A54. Esta dirección local del teléfono depende del reenvío USB. No abras el HTML como archivo. Una dirección HTTP de la red Wi-Fi no sirve para Web NFC.
4. Lee dos veces la misma tarjeta, retirándola entre lecturas. Si se detecta el mismo identificador, inicia sesión en la página principal, abre el perfil de prueba, pulsa **Vincular NFC**, acerca la tarjeta y confirma. Desde **Mi aula** usa **Leer tarjeta**. Verifica que abre el perfil correcto sin tocar el saldo. Repite con otra tarjeta y revisa que no comparta identificador.
5. Si falla, verifica **Ajustes → Conexiones → NFC y pagos sin contacto**, el permiso de Chrome, la posición y el chip exacto de la tarjeta. Si el número cambia o no hay NDEF, usa la búsqueda por curso o nombre. No sobrescribas tarjetas de acceso o de transporte. Antes de considerar una app nativa identifica el chip y el protocolo.
6. Desactiva el reenvío, revoca las autorizaciones de depuración y desactiva la depuración USB al terminar. Para uso habitual sin cable, configura HTTPS.

Documentación de [Chrome USB](https://developer.chrome.com/docs/devtools/remote-debugging/local-server) y [Web NFC](https://developer.chrome.com/docs/capabilities/nfc).

## Pruebas de aceptación

- Ejecuta `node --test test.mjs`. Se crea una base temporal aislada. La prueba móvil opcional usa Chrome y Playwright. Con Chrome instalado ejecuta `npm install --no-save --package-lock=false playwright` y `node mobile.mjs`. Usa memoria y guarda una captura de prueba en data/mobile.png. No necesita tarjetas físicas.
- Crea un estudiante, edita su curso, busca por nombre y curso. Desactívalo, comprueba **Ver inactivos** y reactívalo.
- Con saldo cero cancela una entrega. Verifica cero movimientos. Confirma dos entregas de 10 y canjea un premio de 20. Debe quedar cero y tres movimientos. Intenta otro canje. Debe indicar que faltan puntos.
- Cambia los nombres y valores del catálogo. Revisa que el historial anterior mantenga los originales. Corrige con motivo, comprueba responsable y fecha. Reinicia y comprueba los saldos.
- Genera acceso de consulta y entra en ventana privada. Debe aparecer solo ese estudiante y ningún botón de gestión. Revoca desde el docente y recarga.
- Comprueba lectura doble, duplicado en otro perfil, desvinculación y búsqueda manual en el A54. Verifica también el tamaño de texto y el teclado en ambas orientaciones.

## Datos, Git y respaldo

SQLite reside en data/edu.sqlite. teacher guarda el hash scrypt con sal. students guarda el curso, el vínculo y el hash de acceso. items reúne categorías y premios. movements conserva estudiante, elemento, motivo, importe con signo, fecha UTC, responsable y clave única de solicitud. El saldo es la suma de movimientos. SQLite impide saldos negativos y cambios o borrados del historial. El docente único se identifica como Docente. Una corrección se registra como otro movimiento.

La versión 1 de schema.sql inicializa las tablas dentro de una transacción. No hay migraciones previas. Antes de cada cambio importante ejecuta `node backup.mjs`, comprueba que se informa un respaldo verificado y copia el archivo de backups a almacenamiento cifrado separado. Protege la cuenta Windows y el disco. SQLite no está cifrado por la aplicación. Para ensayar una restauración usa otra carpeta con la misma versión del código, crea data y copia allí el respaldo como edu.sqlite. Inicia con otro PORT y valida estudiantes, saldos e historial antes de sustituir cualquier dato real. Conserva siempre la base original.

Git ya está inicializado. Revisa `git status --short`, prepara solo código y documentación con `git add .gitignore *.mjs *.cmd schema.sql public README.md`, revisa `git diff --cached` y ejecuta `git commit -m "Piloto local profepablo_stem"`. Etiqueta las versiones validadas y usa un repositorio privado autorizado. No subas datos, capturas reales, códigos, certificados ni secretos.

## Instalación y publicación de prueba

- PORT es opcional y por defecto vale 3210. ORIGIN por defecto es http://localhost:3210. No hay claves externas. Para el piloto de red usa una máquina de prueba con volumen persistente, un solo proceso de Node y una copia limpia del proyecto. No publiques la carpeta data ni los respaldos. Un alojamiento solo de archivos estáticos no ejecuta este servidor.
- Configura un nombre DNS que controles y un proxy inverso HTTPS con certificado válido para el A54. Mantén Node en 127.0.0.1 y reenvía al puerto elegido conservando Host y Origin originales. Restringe la red al entorno escolar autorizado. En PowerShell configura `$env:ORIGIN = Read-Host 'Origen HTTPS real sin barra final'` y ejecuta `node server.mjs`. Se activan cookies Secure. No uses el origen de prueba con datos de producción.
- Desde Chrome visita el origen real, comprueba el certificado, inicia sesión y prueba el recorrido completo anterior. En el menú elige **Agregar a pantalla principal** o **Instalar aplicación** si se ofrece. El manifiesto permite abrir la aplicación en modo independiente en navegadores compatibles. Mantén encendido el servidor.
- Antes de producción verifica restauración, revisión de permisos, controles de acceso de red, actualizaciones, procedimientos para pérdida de contraseña y política de datos del establecimiento. Publica la versión Git probada sobre una base separada. No hay hosting, dominio ni certificado configurados en esta entrega.
