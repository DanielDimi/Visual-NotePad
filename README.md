# Visual NotePad

Editor local para Windows x64 en Fase 3. Incluye biblioteca de notas Markdown, edición visual, grupos de editores y recuperación de borradores. Los perfiles nuevos arrancan en oscuro y recuerdan la elección de tema.

## Espacio de trabajo

Abre el menú junto a **VNP** para crear, abrir, guardar o cerrar documentos. El botón lateral pliega el explorador. Arrastra su borde para cambiar el ancho. La luna y el sol alternan los temas.

1. Pulsa **+** en la fila de pestañas del grupo donde quieres crear un documento.
2. Usa **Dividir a la derecha** o **Dividir abajo** para añadir otro editor. Puedes repetir la operación dentro de cualquier grupo y arrastrar cada separador.
3. Arrastra una pestaña o un archivo del explorador al borde superior, inferior, izquierdo o derecho. El área sombreada anticipa la división. En las esquinas gana el borde más cercano en proporción al tamaño del editor. En caso de empate se usa izquierda o derecha. Suelta en el centro para abrir o mover dentro del grupo, o sobre una pestaña para insertar delante. Al mover la última pestaña se elimina el grupo vacío. **Unir grupo** traslada sus pestañas al primer grupo restante.
4. Selecciona el editor que quieres guardar. La barra inferior refleja el documento activo. Al salir se conservan las divisiones, pestañas, selecciones, grupo activo, tema y ancho y visibilidad del explorador. Para volver a navegar por una carpeta, ábrela de nuevo.

## Biblioteca y borradores

1. Pulsa **Elegir biblioteca** junto a Biblioteca en el lateral y selecciona una carpeta local. La aplicación recuerda la ruta. Al cambiar de ubicación, las notas abiertas de la anterior pasan a guardado manual y los archivos siguen en su carpeta original.
2. Usa **Nueva nota** o **Nueva carpeta** y selecciona el destino. Cada nota es un archivo UTF-8 con extensión `.md`. El menú de tres puntos permite renombrar o mover, y eliminar previa confirmación. La eliminación usa la papelera del sistema. Las carpetas con contenido ajeno a la biblioteca quedan protegidas.
3. Escribe en **Buscar notas** para filtrar por nombre y contenido, incluidos los cambios abiertos. La búsqueda recorre las subcarpetas localmente. Usa **Actualizar biblioteca** para ver cambios de organización realizados desde fuera.

La barra inferior indica el origen del documento. Las notas abiertas o creadas desde **Biblioteca** llevan un icono de libro y se autoguardan tras unos 800 ms. Los documentos externos se guardan explícitamente con Ctrl+S. **Guardar como** en otra ruta vincula la pestaña a la copia externa. Los documentos sin nombre y los borradores conservados se recuperan desde la sesión local.

## Markdown

Abre un archivo `.md` o crea un documento sin nombre. Cada grupo recuerda su propio modo.

- **Código** permite editar la fuente con CodeMirror 6.
- **Visual** permite escribir sobre el texto formateado. Selecciona texto y pulsa el botón derecho para aplicar negrita, cursiva, tachado, enlace, dos niveles de encabezado, listas o código en línea. Ctrl+Z deshace la edición. Las tareas se pueden marcar en esta vista.
- **Dividido** muestra la fuente y el resultado en paralelo. El desplazamiento se sincroniza proporcionalmente en ambos sentidos.

Los bloques delimitados admiten selección de lenguaje y copia de su contenido. Shiki carga los temas y las gramáticas locales al necesitarlos. Los lenguajes desconocidos y los bloques de más de 50 000 caracteres se muestran como texto plano.

### Conversión y seguridad

En la prueba de ida y vuelta de Milkdown con CommonMark y GFM, una referencia se convirtió en enlace directo y un bloque con virgulillas perdió sus metadatos. La aplicación usa unified, remark-parse y remark-gfm para obtener nodos con posiciones de origen. La vista visual aplica cambios de rango al documento de CodeMirror y comparte su historial. Cambiar de modo evita serializar el árbol. Los paquetes de representación se cargan al entrar en Visual o Dividido.

React solo crea elementos previstos. HTML incrustado y construcciones sin soporte se muestran como texto protegido. Los enlaces muestran su destino al pasar el puntero y permanecen inactivos. Se admiten imágenes relativas PNG, JPEG, GIF y WebP de hasta 5 MiB en la carpeta del Markdown o sus subcarpetas, sin rutas ascendentes, enlaces simbólicos ni solicitudes externas. En documentos sin guardar hace falta guardar como Markdown para resolver imágenes relativas.

Para ajustar delimitadores, referencias, tablas complejas, escapes o HTML usa Código. Algunos escapes se muestran literalmente al editar. El análisis visual se ejecuta en el hilo de la interfaz y puede ralentizar documentos muy grandes.

## Instalación y uso

Se ha probado con Node.js 24.18 y npm 11.16. Desde PowerShell en la raíz del proyecto, ejecuta los comandos siguientes. La instalación y la primera descarga de Electron necesitan conexión.

```powershell
npm.cmd ci
npm.cmd start
```

Para generar la carpeta ejecutable, cierra la copia empaquetada y ejecuta `npm.cmd run package`. Abre `release\phase3\Visual NotePad-win32-x64\Visual NotePad.exe` junto a sus archivos auxiliares. La aplicación funciona sin conexión.

| Acción | Teclas |
| --- | --- |
| Nuevo / abrir archivo / abrir carpeta | Ctrl+N / Ctrl+O / Ctrl+Mayús+O |
| Guardar / guardar como | Ctrl+S / Ctrl+Mayús+S |
| Cerrar pestaña / salir conservando la sesión | Ctrl+W / Alt+F4 |

El punto verde identifica cambios pendientes. **Borrador protegido** confirma la persistencia local. La aplicación comprueba cambios en disco al recuperar el foco, cada 15 segundos y antes de escribir. Si se detecta un conflicto, se pausa el autoguardado de esa nota. Usa **Guardar como** con otro nombre para conservar ambas versiones. Al cerrar una pestaña modificada puedes guardar, conservar su borrador en el lateral, descartar o cancelar. Salir mantiene el orden y la pestaña activa.

## Diseño y límites

- Electron proporciona ventanas, diálogos y acceso a disco. El renderer aislado y en sandbox se comunica mediante un puente de operaciones concretas e identificadores. Se bloquean permisos, navegación y ventanas emergentes. El código abierto se muestra como texto.
- React y Lucide componen la interfaz. CodeMirror 6 conserva el historial en memoria por pestaña y carga los lenguajes PHP, HTML, CSS, JS, Java, Markdown, JSON y XML bajo demanda. Las ediciones viajan por IPC como rangos. El resto de extensiones utiliza texto plano.
- SQLite integrado en Node guarda la sesión en `session.sqlite` dentro del perfil de Electron del usuario. El texto se almacena localmente sin cifrar. La primera edición programa una escritura a los 500 ms y salir solicita otra inmediata. Las sesiones antiguas migran al guardar. Una transacción actualiza los metadatos y solo los textos modificados. Una interrupción puede perder pulsaciones posteriores a la última confirmación.
- Archivos UTF-8 de hasta 16 MiB. Se conserva el BOM y se utiliza el primer tipo de salto de línea detectado en todo el archivo. Los nuevos usan CRLF. Los archivos binarios con NUL y las secuencias UTF-8 inválidas se rechazan.
- El guardado sincroniza un temporal vecino, compara SHA-256 y renombra. Queda una pequeña ventana de carrera entre comparación y reemplazo. La biblioteca requiere almacenamiento local.
- TypeScript y los paquetes de tipos verifican los dos procesos. Vite compila la interfaz. Electron Packager genera la aplicación de prueba y Prettier uniforma el formato. Las dependencias se instalan para desarrollo porque la interfaz queda empaquetada y el proceso principal utiliza módulos integrados.

## Verificación

```powershell
npm.cmd test
npm.cmd run package
node tests/desktop.cjs
node tests/markdown.cjs
node tests/library.cjs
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
