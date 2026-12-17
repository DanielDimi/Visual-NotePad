# Visual NotePad

Editor local para Windows x64 en Fase 1.1. Incluye edición de texto por grupos, explorador de una carpeta a la vez, guardado explícito y recuperación de sesión. Markdown se edita en modo fuente.

## Espacio de trabajo

Abre el menú junto a **VNP** para crear, abrir, guardar o cerrar documentos. El botón lateral pliega el explorador. Arrastra su borde para cambiar el ancho. La luna y el sol alternan los temas.

1. Pulsa **+** en la fila de pestañas del grupo donde quieres crear un documento.
2. Usa **Dividir a la derecha** o **Dividir abajo** para añadir otro editor. Puedes repetir la operación dentro de cualquier grupo y arrastrar cada separador.
3. Arrastra una pestaña hasta otro grupo o sobre otra pestaña para insertarla delante. Cada documento ocupa una sola pestaña. **Unir grupo** traslada sus pestañas al primer grupo restante.
4. Selecciona el editor que quieres guardar. La barra inferior refleja el documento activo. Al salir se conservan las divisiones, pestañas, selecciones, grupo activo, tema y ancho y visibilidad del explorador. Para volver a navegar por una carpeta, ábrela de nuevo.

La sesión anterior se importa en un grupo. El árbol de distribución contiene identificadores y proporciones. El texto sigue en el modelo de documentos. Cada panel aloja una vista de CodeMirror y define el ámbito de la futura barra flotante. La edición visual queda pendiente de aprobación de la Fase 2.

## Instalación y uso

Se ha probado con Node.js 24.18 y npm 11.16. Desde PowerShell en la raíz del proyecto, ejecuta los comandos siguientes. La instalación y la primera descarga de Electron necesitan conexión.

```powershell
npm.cmd ci
npm.cmd start
```

Para generar la carpeta ejecutable, cierra la copia empaquetada y ejecuta `npm.cmd run package`. Abre `release\Visual NotePad-win32-x64\Visual NotePad.exe` junto a sus archivos auxiliares. La aplicación funciona sin conexión.

| Acción | Teclas |
| --- | --- |
| Nuevo / abrir archivo / abrir carpeta | Ctrl+N / Ctrl+O / Ctrl+Mayús+O |
| Guardar / guardar como | Ctrl+S / Ctrl+Mayús+S |
| Cerrar pestaña / salir conservando la sesión | Ctrl+W / Alt+F4 |

El punto verde identifica cambios pendientes. **Borrador protegido** confirma la persistencia local. Para escribir el archivo original usa Guardar. Si cambia en disco, usa Guardar como con un nombre diferente. Al cerrar una pestaña modificada puedes guardar, conservar su borrador en el explorador, descartar o cancelar. Salir mantiene el orden y la pestaña activa.

## Diseño y límites

- Electron proporciona ventanas, diálogos y acceso a disco. El renderer aislado y en sandbox se comunica mediante un puente de operaciones concretas e identificadores. Se bloquean permisos, navegación y ventanas emergentes. El código abierto se muestra como texto.
- React y Lucide componen la interfaz. CodeMirror 6 conserva el historial en memoria por pestaña y carga los lenguajes PHP, HTML, CSS, JS, Java, Markdown, JSON y XML bajo demanda. Las ediciones viajan por IPC como rangos. El resto de extensiones utiliza texto plano.
- SQLite integrado en Node almacena la sesión completa en `session.sqlite` dentro del perfil de Electron del usuario. Incluye texto local sin cifrar. La primera edición programa una escritura a los 500 ms y salir solicita otra inmediata. Una interrupción puede perder ediciones pendientes de confirmación. Serializar la sesión completa puede ralentizar el uso con muchas pestañas grandes.
- Archivos UTF-8 de hasta 16 MiB. Se conserva el BOM y se utiliza el primer tipo de salto de línea detectado en todo el archivo. Los nuevos usan CRLF. Los archivos binarios con NUL y las secuencias UTF-8 inválidas se rechazan.
- El guardado sincroniza un temporal vecino, compara SHA-256 y renombra. Queda una pequeña ventana de carrera entre comparación y reemplazo. Se recomienda probar con almacenamiento local. Los conflictos se resuelven guardando una copia. El modo visual, vista previa y biblioteca corresponden a fases posteriores.
- TypeScript y los paquetes de tipos verifican los dos procesos. Vite compila la interfaz. Electron Packager genera la aplicación de prueba y Prettier uniforma el formato. Las dependencias se instalan para desarrollo porque la interfaz queda empaquetada y el proceso principal utiliza módulos integrados.

## Verificación

```powershell
npm.cmd test
npm.cmd run package
node tests/desktop.cjs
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
