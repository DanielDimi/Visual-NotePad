# Visual NotePad

Editor local para Windows x64, **v1.0.0**. Incluye biblioteca de notas Markdown, edición visual, grupos de editores y recuperación de borradores. Los perfiles nuevos arrancan en oscuro y recuerdan la elección de tema.

## Instalar o actualizar en Windows x64

[Descargas y notas de la versión](https://github.com/DanielDimi/Visual-NotePad/releases/tag/v1.0.0) · [Historial](CHANGELOG.md)

- Cierra Visual NotePad. Ejecuta `Visual-NotePad-1.0.0-x64-setup.exe` y sigue el asistente por usuario. El acceso de Inicio se llama **Visual NotePad 1**. La instalación utiliza su propia carpeta de programas. Para actualizar, cierra la aplicación e instala sobre la misma cuenta.
- **Si utilizabas RC 1 o RC 2**, la nueva instalación se registra por separado y reutiliza tu perfil. No ejecutes el desinstalador antiguo si la carpeta contiene proyectos o documentos. Puede borrar el directorio completo. Haz una copia independiente de los datos antes de gestionar esa instalación anterior.
- Para ejecutar sin instalar, extrae **todo** `Visual-NotePad-1.0.0-x64-portable.zip` en una carpeta nueva y abre `Visual NotePad.exe`. Ambos formatos incluyen Electron y su entorno de ejecución. Funcionan sin conexión y sin instalar Node.js.
- Ambos comparten el perfil de Windows en `%APPDATA%\Visual NotePad`. El ZIP transporta los binarios. La sesión, preferencias y borradores se quedan en el equipo. La biblioteca permanece en la carpeta elegida. Conserva una copia de ambas carpetas antes de actualizar, con la aplicación cerrada.
- La aplicación carece de firma digital y Windows puede advertir sobre el editor desconocido. Verifica la procedencia y el SHA-256 antes de ejecutar. La distribución y las actualizaciones son manuales.

## Espacio de trabajo

La barra junto a **VNP** se maneja con el ratón o con F10, flechas, Intro y Escape.

- **File** crea y abre archivos o carpetas. **Open Recent** recuerda hasta cinco rutas externas en el perfil local. **Save All** guarda las pestañas abiertas modificadas en orden y solicita un destino para cada borrador nuevo. Si cancelas o hay un conflicto se detiene. Los archivos ya escritos se conservan.
- **Edit** incluye historial, portapapeles, selección, búsqueda y reemplazo. **Find** y **Replace** usan el panel de CodeMirror. Al buscar desde Visual se abre Dividido para mostrar la fuente. **Find in Library** busca en la biblioteca seleccionada.
- **View** permite ir al explorador, biblioteca y borradores recuperados, cambiar el modo Markdown del grupo activo, tema, zoom y pantalla completa.
- **Help** muestra los atajos y la versión. El enlace a GitHub abre el navegador y requiere conexión. El editor funciona sin red.

El botón lateral pliega el explorador. Arrastra su borde para cambiar el ancho. La luna y el sol dan acceso rápido a Visual Light y Visual Dark.

1. Pulsa **+** en la fila de pestañas del grupo donde quieres crear un documento.
2. Los grupos se crean exclusivamente por arrastre. Ajusta cada separador con el puntero o las flechas del teclado. El último grupo permanece disponible aunque cierres todos los documentos.
3. Arrastra una pestaña o un archivo del explorador al borde superior, inferior, izquierdo o derecho. El área sombreada anticipa la división. En las esquinas gana el borde más cercano en proporción al tamaño del editor. En caso de empate se usa izquierda o derecha. Suelta en el centro para abrir o mover dentro del grupo, o sobre una pestaña para insertar delante. Al mover la última pestaña se elimina el grupo vacío. **Unir grupo** traslada sus pestañas al primer grupo restante.
4. Selecciona el editor que quieres guardar. La barra inferior refleja el documento activo. Al salir se conservan las divisiones, pestañas, selecciones, grupo activo, tema y ancho y visibilidad del explorador. Para volver a navegar por una carpeta, ábrela de nuevo.

## Temas

**View → Themes** permite elegir Visual Dark, Visual Light, Midnight, Dracula, Nord o Monokai. Los perfiles anteriores conservan la preferencia clara u oscura. CodeMirror, Shiki y los componentes de la aplicación comparten los colores. Los diálogos nativos usan el esquema claro u oscuro que admite Windows.

1. Abre **View → Themes → Advanced…** y elige una paleta de origen. Pulsa **Crear copia** o **Duplicar** y escribe un nombre único.
2. Cambia las muestras o introduce valores `#RRGGBB`. La previsualización actualiza 18 colores, incluidos fondos, pestañas, selección y sintaxis. El texto principal requiere contraste de al menos 3 a 1 con los fondos principales. Se trata de una comprobación parcial de legibilidad.
3. **Guardar** aplica los cambios. **Cancelar** o Escape restaura la paleta anterior. **Restablecer** recupera los colores del predefinido de origen. Para renombrar, cambia el nombre de un tema propio y guarda. La eliminación tiene confirmación.
4. **Exportar JSON** crea un archivo nuevo sin sobrescribir otro. **Importar JSON** carga una vista previa. Pulsa Guardar para conservarla. Se admiten hasta 32 temas propios y archivos UTF-8 de hasta 16 KiB, con los campos `version` (1), `name`, `base` y `colors`. Utiliza un tema exportado como plantilla. Se rechazan claves adicionales, CSS libre y valores inválidos.

## Biblioteca y borradores

1. Pulsa **Elegir biblioteca** junto a Biblioteca en el lateral y selecciona una carpeta local. La aplicación recuerda la ruta. Al cambiar de ubicación, las notas abiertas de la anterior pasan a guardado manual y los archivos siguen en su carpeta original.
2. Usa **Nueva nota** o **Nueva carpeta** y selecciona el destino. Cada nota es un archivo UTF-8 con extensión `.md`. El menú de tres puntos permite renombrar o mover, y eliminar previa confirmación. La eliminación usa la papelera del sistema. Las carpetas con contenido ajeno a la biblioteca quedan protegidas.
3. Escribe en **Buscar notas** para filtrar por nombre y contenido, incluidos los cambios abiertos. La búsqueda recorre las subcarpetas localmente. Usa **Actualizar biblioteca** para ver cambios de organización realizados desde fuera.

La barra inferior indica el origen del documento. Las notas abiertas o creadas desde **Biblioteca** llevan un icono de libro y se autoguardan tras unos 800 ms. Los documentos externos se guardan explícitamente con Ctrl+S. **Guardar como** en otra ruta vincula la pestaña a la copia externa. Los documentos sin nombre y los borradores conservados se recuperan desde la sesión local.

## Markdown

Abre un archivo `.md` o crea un documento sin nombre. Cada grupo recuerda su propio modo.

- **Código** permite editar la fuente con CodeMirror 6.
- **Visual** permite escribir sobre el documento formateado y marcar tareas.
- **Dividido** permite editar la fuente y el documento formateado en paralelo. Ambas superficies comparten el historial de CodeMirror y sincronizan el desplazamiento proporcionalmente.

Haz clic derecho en Visual o en cualquiera de los dos paneles de Dividido. **Edit → Format Markdown** abre la misma barra. Con texto seleccionado puedes aplicar negrita, cursiva, tachado, enlace o código en línea. Sin selección puedes activar formatos para la próxima escritura. El botón **H** ofrece texto normal y seis niveles de encabezados. El desplegable flota debajo de la barra y adapta su altura o se abre hacia arriba si falta espacio. Encabezados y listas actúan sobre la línea actual o las líneas seleccionadas. Los botones resaltan el formato detectado. Usa Código para ajustes de delimitadores anidados o construcciones protegidas.

Los bloques delimitados admiten selección de lenguaje y copia de su contenido. Shiki carga las gramáticas locales bajo demanda y usa variables CSS. Los lenguajes desconocidos y los bloques de más de 50 000 caracteres se muestran como texto plano.

### Conversión y seguridad

En la prueba de ida y vuelta de Milkdown con CommonMark y GFM, una referencia se convirtió en enlace directo y un bloque con virgulillas perdió sus metadatos. La aplicación usa unified, remark-parse y remark-gfm para obtener nodos con posiciones de origen. La vista visual aplica cambios de rango al documento de CodeMirror y comparte su historial. Cambiar de modo evita serializar el árbol. Los paquetes de representación se cargan al entrar en Visual o Dividido.

React solo crea elementos previstos. HTML incrustado y construcciones sin soporte se muestran como texto protegido. Los enlaces muestran su destino al pasar el puntero y permanecen inactivos. Se admiten imágenes relativas PNG, JPEG, GIF y WebP de hasta 5 MiB en la carpeta del Markdown o sus subcarpetas, sin rutas ascendentes, enlaces simbólicos ni solicitudes externas. En documentos sin guardar hace falta guardar como Markdown para resolver imágenes relativas.

Para ajustar delimitadores, referencias, tablas complejas, escapes o HTML usa Código. Algunos escapes se muestran literalmente al editar. El análisis visual se ejecuta en el hilo de la interfaz y puede ralentizar documentos muy grandes.

## Desarrollo

Se ha probado con Node.js 24.18 y npm 11.16. Desde PowerShell en la raíz del proyecto, ejecuta los comandos siguientes. La instalación y la primera descarga de Electron necesitan conexión.

```powershell
npm.cmd ci
npm.cmd start
```

Para generar el instalador NSIS, ZIP y carpeta `win-unpacked`, cierra la copia empaquetada y ejecuta `npm.cmd run package`. La salida queda en `release\1.0.0\`. La primera compilación descarga herramientas. La publicación automática está deshabilitada.

## Atajos

| Acción | Teclas |
| --- | --- |
| Nuevo / abrir archivo / abrir carpeta | Ctrl+N / Ctrl+O / Ctrl+Mayús+O |
| Guardar / guardar como | Ctrl+S / Ctrl+Mayús+S |
| Cerrar pestaña / salir conservando la sesión | Ctrl+W / Alt+F4 |
| Pestaña siguiente / anterior del grupo | Ctrl+Tab / Ctrl+Mayús+Tab |
| Grupo siguiente / anterior | F6 / Mayús+F6 |
| Mostrar u ocultar el explorador | Ctrl+Mayús+E |
| Ajustar separador con foco | Flechas en su eje |
| Menús / pantalla completa | F10 / F11 |
| Buscar / reemplazar / buscar en biblioteca | Ctrl+F / Ctrl+H / Ctrl+Mayús+F |
| Ampliar / reducir / restablecer | Ctrl++ / Ctrl+- / Ctrl+0 |
| Cortar / copiar / pegar / seleccionar todo | Ctrl+X / Ctrl+C / Ctrl+V / Ctrl+A |
| Deshacer / rehacer | Ctrl+Z / Ctrl+Y |

El punto de color de la pestaña identifica cambios pendientes. **Borrador protegido** confirma la persistencia local. La aplicación comprueba cambios en disco al recuperar el foco, cada 15 segundos y antes de escribir. Si se detecta un conflicto, se pausa el autoguardado de esa nota. Usa **Guardar como** con otro nombre para conservar ambas versiones. Al cerrar una pestaña modificada puedes guardar, conservar su borrador en el lateral, descartar o cancelar. Salir mantiene el orden y la pestaña activa.

## Diseño y límites

- Electron proporciona ventanas, diálogos y acceso a disco. El renderer aislado y en sandbox se comunica mediante un puente de operaciones concretas e identificadores. Se bloquean permisos, navegación y ventanas emergentes. El código abierto se muestra como texto.
- React y Lucide componen la interfaz. CodeMirror 6 conserva el historial en memoria por pestaña y carga los lenguajes PHP, HTML, CSS, JS, Java, Markdown, JSON y XML bajo demanda. Las ediciones viajan por IPC como rangos. El resto de extensiones utiliza texto plano.
- SQLite integrado en Node guarda la sesión en `session.sqlite` dentro del perfil de Electron del usuario. El texto se almacena localmente sin cifrar. La primera edición programa una escritura a los 500 ms y salir solicita otra inmediata. Las sesiones antiguas migran al guardar. Una transacción actualiza los metadatos y solo los textos modificados. Una interrupción puede perder pulsaciones posteriores a la última confirmación.
- Archivos UTF-8 de hasta 16 MiB. Se conserva el BOM y se utiliza el primer tipo de salto de línea detectado en todo el archivo. Los nuevos usan CRLF. Los archivos binarios con NUL y las secuencias UTF-8 inválidas se rechazan.
- El guardado sincroniza un temporal vecino, compara SHA-256 y renombra. Queda una pequeña ventana de carrera entre comparación y reemplazo. La biblioteca requiere almacenamiento local.
- TypeScript y los paquetes de tipos verifican los dos procesos. Vite compila la interfaz. electron-builder sustituye a Electron Packager para crear el asistente NSIS y el ZIP desde la misma compilación. Prettier uniforma el formato. Las dependencias se instalan para desarrollo porque la interfaz queda empaquetada y el proceso principal utiliza módulos integrados.

El instalador usa una identidad nueva desde RC 3. `build/installer.nsh` limita la limpieza a rutas de la aplicación y evita el borrado recursivo. Al cambiar Electron, revisa la lista de binarios y locales y vuelve a comprobar instalación, actualización y desinstalación. Los ajustes de dependencias en `package.json` fijan versiones corregidas de tar, glob, minimatch, semver y ASAR. Los objetivos compatibles son NSIS y ZIP para Windows x64. No se ha validado Squirrel.

## Verificación

Se declara directamente `@codemirror/search`, ya incluido en CodeMirror, para abrir su panel desde Edit sin duplicar la búsqueda ni el historial.

```powershell
npm.cmd test
npm.cmd run package
node tests/desktop.cjs
node tests/markdown.cjs
node tests/library.cjs
node tests/ux.cjs
node tests/themes.cjs
node tests/performance.cjs
node tests/startup.cjs
```

El ejecutor integrado de Node comprueba guardado, conflictos, codificación y persistencia. Playwright Core controla el ejecutable con un perfil temporal, sustituye los diálogos de selección, desactiva la red de la pestaña y termina el árbol de procesos de prueba para comprobar la recuperación. Cierra otras instancias antes de medir. Los tiempos incluyen la automatización hasta mostrar el editor, con caché del sistema sin controlar. Se suman los conjuntos de trabajo de los procesos de Electron, que pueden contar páginas compartidas varias veces. También se informa de memoria privada en MiB.

## Línea base de Fase 1

Windows x64, Intel Core i5-1334U, Electron 45.8.1. Tres perfiles temporales nuevos. Tiempos hasta que aparece el primer editor de 2554, 1767 y 1636 ms, con mediana de 1767 ms. Medianas de cuatro procesos tras 1,2 s de espera por escenario.

| Escenario | Conjunto de trabajo agregado | Memoria privada |
| --- | ---: | ---: |
| Documento nuevo | 350,4 MiB | 182,6 MiB |
| Borrador y PHP editado | 364,7 MiB | 224,4 MiB |

## Mediciones de la Fase 1.1

Se repitió el mismo recorrido empaquetado con tres perfiles nuevos. Los tiempos hasta el editor fueron 1693, 927 y 776 ms. Las cifras siguientes son medianas. El estado de la caché y la carga del equipo pueden influir especialmente en el arranque.

| Métrica | Fase 1 | Fase 1.1 |
| --- | ---: | ---: |
| Arranque | 1767 ms | 927 ms |
| Memoria privada con documento nuevo | 182,6 MiB | 178,2 MiB |
| Memoria privada con borrador y PHP | 224,4 MiB | 221,9 MiB |
| Conjunto de trabajo con documento nuevo | 350,4 MiB | 349,1 MiB |
| Conjunto de trabajo con borrador y PHP | 364,7 MiB | 365,8 MiB |

La comparación mantiene un solo grupo para reproducir la carga inicial. Después de medir, la prueba de escritorio divide el espacio en tres grupos, mueve una pestaña, modifica los documentos, redimensiona paneles y explorador, cambia el tema y verifica la restauración y la unión de grupos.

## Rendimiento de la Fase 2

Medianas del ejecutable Windows x64 en tres perfiles nuevos. Los arranques fueron 746, 689 y 657 ms. El escenario comparable usa un grupo con el modo Código. Las diferencias de caché y carga del equipo impiden atribuir las variaciones de arranque solo a los cambios de código.

| Métrica | Fase 1 | Fase 1.1 | Fase 2 |
| --- | ---: | ---: | ---: |
| Hasta mostrar el editor | 1767 ms | 927 ms | 689 ms |
| Memoria privada inicial | 182,6 MiB | 178,2 MiB | 177,9 MiB |
| Memoria privada con borrador y PHP | 224,4 MiB | 221,9 MiB | 226,4 MiB |
| Conjunto de trabajo inicial | 350,4 MiB | 349,1 MiB | 349,6 MiB |
| Conjunto de trabajo con borrador y PHP | 364,7 MiB | 365,8 MiB | 371,5 MiB |

En una ejecución adicional de tests/markdown.cjs la memoria privada alcanzó 284,0 MiB al final del recorrido con dos grupos, uno en Dividido y otro en Visual, tras cargar Shiki. La prueba cubre GFM, imágenes locales, HTML inerte, conservación de bytes, selector de lenguaje, copia con portapapeles simulado, edición, formato y deshacer.

## Rendimiento de la Fase 3

Medianas de tres perfiles temporales del ejecutable Windows x64, con un grupo en modo Código y sin biblioteca seleccionada. Los tiempos hasta mostrar el primer editor fueron 638, 742 y 819 ms.

| Métrica | Fase 1 | Fase 1.1 | Fase 2 | Fase 3 |
| --- | ---: | ---: | ---: | ---: |
| Hasta mostrar el editor | 1767 ms | 927 ms | 689 ms | 742 ms |
| Memoria privada inicial | 182,6 MiB | 178,2 MiB | 177,9 MiB | 184,8 MiB |
| Memoria privada con borrador y PHP | 224,4 MiB | 221,9 MiB | 226,4 MiB | 233,8 MiB |
| Conjunto de trabajo inicial | 350,4 MiB | 349,1 MiB | 349,6 MiB | 356,0 MiB |
| Conjunto de trabajo con borrador y PHP | 364,7 MiB | 365,8 MiB | 371,5 MiB | 377,2 MiB |

La mediana de arranque aumentó 53 ms y la memoria privada con dos documentos subió 7,4 MiB respecto a la Fase 2. La caché y la carga del equipo pueden influir. El recorrido adicional de Markdown con dos grupos registró 284,0 MiB de memoria privada en una ejecución.

Se verificaron 11 pruebas unitarias, tres recorridos de escritorio, uno de Markdown y uno de biblioteca. La prueba de biblioteca usa archivos temporales reales y simula la papelera para comprobar la cancelación y la confirmación. También modifica el original desde fuera, termina el proceso y comprueba la recuperación del borrador y la conservación del original. Las pruebas de almacenamiento provocan un fallo de transacción SQLite y un destino desaparecido.

## Fase 4 · v1.0.0-rc.1

La restauración solapa la creación de ventana y la lectura de archivos limpios en lotes de tres. Al cambiar de pestaña se libera el analizador de sintaxis y se conserva el historial. Las revisiones de edición se comprueban fuera del estado de presentación para evitar redibujar todas las pestañas con cada pulsación. En Dividido, por encima de 50 000 caracteres se agrupan actualizaciones de vista previa durante 120 ms. El selector de lenguaje comprueba que la fuente siga vigente antes de cambiarla.

Medianas de tres perfiles nuevos en Windows x64, con tiempos de 739, 764 y 762 ms hasta el primer editor. Se midió el ejecutable de `win-unpacked` con el mismo procedimiento de escritorio.

| Métrica | Fase 1 | Fase 1.1 | Fase 2 | Fase 3 | RC 1 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Primer editor (ms) | 1767 | 927 | 689 | 742 | 762 |
| Privada inicial (MiB) | 182,6 | 178,2 | 177,9 | 184,8 | 186,3 |
| Privada con borrador y PHP (MiB) | 224,4 | 221,9 | 226,4 | 233,8 | 233,7 |
| Conjunto de trabajo inicial (MiB) | 350,4 | 349,1 | 349,6 | 356,0 | 357,6 |
| Conjunto de trabajo con dos pestañas (MiB) | 364,7 | 365,8 | 371,5 | 377,2 | 377,7 |

Respecto a Fase 3 el inicio tardó 20 ms más y la memoria inicial subió 1,5 MiB. La muestra pequeña y las variaciones de caché impiden concluir una mejora global. El recorrido Markdown con Shiki registró 285,4 MiB privados frente a 284,0 MiB en Fase 3.

Pasaron 12 pruebas unitarias y los recorridos de escritorio, Markdown, biblioteca y carga. La prueba de carga abrió un texto de 2 MiB en 144 ms. Con diez pestañas y tres grupos midió 35 ms desde la inserción hasta ver el cambio y 264,3 MiB privados. Son observaciones de una ejecución con automatización, sin extrapolar a Markdown complejo o al límite de 16 MiB. Tras reiniciar se comprobó el contenido completo del archivo editado y la restauración de los grupos. Para repetir la transición de perfil, pasa como argumento a `node tests/performance.cjs` la ruta del ejecutable de Fase 3. Se comprobaron el nombre de aplicación, el tema claro elegido, el borrador, la ruta de biblioteca y una nota en un perfil temporal.

### Verificación de distribución

El SHA-256 de `resources/app.asar` coincidió en los dos paquetes y el ejecutable probado. El verificador 7-Zip detectó datos después del archivo 7z incrustado en el contenedor NSIS y validó su contenido. Queda por probar el asistente completo en un Windows limpio. Las pruebas de accesibilidad cubren navegación, atajos y separadores con teclado. Falta una evaluación con lector de pantalla.

Huellas de esta compilación local, verificables con `Get-FileHash` en PowerShell. Al recompilar pueden cambiar.

| Archivo | SHA-256 |
| --- | --- |
| Visual-NotePad-1.0.0-rc.1-x64-setup.exe | `C172B96FC87B673A704B130329F1AE67564D3B795C1E2473AF9CA18C2CAE1B25` |
| Visual-NotePad-1.0.0-rc.1-x64-portable.zip | `A4F930C20AD67D191E221A041BE50544C9B31FB699D0F184D51E5CE5FA4FC7E6` |

En la RC 1, `npm audit` informó de 12 avisos moderados y uno alto en `tar` dentro de la cadena de herramientas. Se actualizaron las dependencias afectadas en la fase 5. La auditoría completa incluye las dependencias de desarrollo porque Vite incorpora parte de ellas al ejecutable.

## Fase 4.1 · v1.0.0-rc.2

El editor visual y el de fuente envían cambios de rango al mismo documento de CodeMirror. El formato pendiente sin selección se aplica al escribir. La selección se restaura con posiciones del Markdown original y los cambios de la proyección se descartan si esta ha quedado desactualizada. Para editar referencias o contenido protegido utiliza Código.

El recorrido `tests/ux.cjs` cubre navegación de menús, temas, zoom, formato pendiente y activo, selección en la fuente, escritura en ambos paneles, corte con portapapeles simulado, deshacer y rehacer, guardado de dos documentos, recientes y restauración del modo Dividido con cambios sin guardar. Las acciones de Help usan un navegador y un diálogo simulados. Pasaron las 12 pruebas unitarias, los tres recorridos de escritorio y los de interfaz, Markdown, biblioteca y carga. La transición de perfil se verificó abriendo con la RC 2 un perfil temporal creado por la RC 1.

### Comparación de rendimiento en Windows x64

Medianas de tres perfiles nuevos con el mismo procedimiento de escritorio. Los tres arranques de la RC 2 fueron 557, 615 y 606 ms.

| Métrica | RC 1 | RC 2 |
| --- | ---: | ---: |
| Hasta mostrar el editor | 762 ms | 606 ms |
| Memoria privada inicial | 186,3 MiB | 185,2 MiB |
| Memoria privada con borrador y PHP | 233,7 MiB | 235,2 MiB |
| Conjunto de trabajo inicial | 357,6 MiB | 358,1 MiB |
| Conjunto de trabajo con dos pestañas | 377,7 MiB | 380,1 MiB |

En una ejecución de carga la apertura de 2 MiB tardó 81 ms y la edición 17 ms, frente a 144 y 35 ms en RC 1. Con diez pestañas y tres grupos se observaron 265,7 MiB privados frente a 264,3 MiB. El recorrido de Markdown registró 294,4 MiB frente a 285,4 MiB. Ahora incluye las seis opciones de encabezado y la segunda superficie editable. Conviene vigilar este aumento de 9 MiB. Son escenarios puntuales y las variaciones de carga y caché impiden atribuir las diferencias únicamente al código.

### Paquetes de la RC 2

7-Zip validó el ZIP y el archivo comprimido incluido en el instalador. Al leer el contenedor NSIS indicó datos adicionales al final del archivo interno, como en la RC 1. El SHA-256 de `resources/app.asar` coincidió con el de la carpeta probada en ambos casos. Sigue pendiente validar el asistente en un Windows limpio y firmar la distribución.

| Archivo | SHA-256 de la compilación local |
| --- | --- |
| Visual-NotePad-1.0.0-rc.2-x64-setup.exe | `BBB3E1A0516A9119182C46C82D2A46A9E2B74FC6715DE90FACD5160635100530` |
| Visual-NotePad-1.0.0-rc.2-x64-portable.zip | `5A86B9ECB0FA2F9563F81D915E91B9544F43F43C7D2FA488DAAC80A877F46B7C` |

## Fases 4.2 y 5 · 1.0.0

Pasaron 14 pruebas unitarias, compilación TypeScript y los recorridos de interfaz, Markdown, biblioteca, temas, escritorio y carga. Se comprobó el selector de encabezados en Visual y Dividido, el color efectivo del código en las seis paletas, JSON inválido y migraciones de perfiles temporales de RC 1 y RC 2. La auditoría completa de npm informó de cero vulnerabilidades conocidas. La revisión de teclado y foco no incluye una certificación de accesibilidad ni pruebas con lector de pantalla.

Un cierre forzado durante los cambios rápidos de pestaña podía recuperar el texto con otra pestaña activa. Ahora se guarda la selección al cambiar de pestaña o grupo. Tres repeticiones del ejecutable corregido restauraron la sesión tras alternar documentos y terminar el proceso por la fuerza. Para el contenido recién tecleado sigue siendo importante esperar a **Borrador protegido**.

### Mediciones de Windows x64

| Escenario | RC 2 histórica | 1.0.0 |
| --- | ---: | ---: |
| Arranque hasta el editor | 606 ms | 829 ms |
| Memoria privada inicial | 185,2 MiB | 178,3 MiB |
| Memoria privada con dos pestañas | 235,2 MiB | 222,0 MiB |
| Conjunto de trabajo inicial | 358,1 MiB | 350,4 MiB |
| Conjunto de trabajo con dos pestañas | 380,1 MiB | 365,7 MiB |
| Markdown con Shiki | 294,4 MiB | 282,0 MiB |
| Diez pestañas y tres grupos | 265,7 MiB | 261,5 MiB |
| Abrir y editar texto de 2 MiB | 81 y 17 ms | 136 y 16 ms |

Las cinco primeras filas son medianas de tres recorridos de escritorio. Las restantes corresponden a una ejecución y la apertura fue más lenta que en la medición histórica. La carga del equipo varía. Para comparar el inicio en la misma sesión, se ejecutó `node tests/startup.cjs "release/1.0.0-rc.2/win-unpacked/Visual NotePad.exe"` alternando perfiles nuevos. RC 2 registró 800, 968 y 931 ms, con mediana de 931 ms y 180,5 MiB privados. La versión 1.0.0 registró 1037, 911 y 863 ms, con mediana de 911 ms y 179,1 MiB. La muestra es pequeña para inferir una mejora general.

### Distribución verificada

En Windows x64 se probó la instalación silenciosa por usuario en una carpeta nueva, la actualización desde una RC 3 interna y la desinstalación. Se conservaron una nota testigo y un perfil aislado con Nord, Dividido y un borrador. El ZIP extraído abrió ese perfil sin conexión. No se usó una máquina virtual limpia ni se recorrieron manualmente las pantallas del asistente.

7-Zip validó ambos paquetes. Al leer el archivo interno de NSIS avisó de datos adicionales al final del archivo comprimido. El código de ambos paquetes coincidió con el probado. SHA-256 de `resources/app.asar` según la compilación local, `6E349061C8E0E1C90461629B9A4D65EC636CBFFE473A7CD5286BAD58446A9013`. Consulta `SHA256SUMS.txt` en la versión de GitHub para comprobar las descargas.
