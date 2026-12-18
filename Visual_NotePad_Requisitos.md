# Visual NotePad — especificación de producto y plan de desarrollo

Versión 1.0.0 · 18 de diciembre de 2026

## 1. Objetivo

Crear una aplicación de escritorio ligera para escribir notas y documentación técnica, editar archivos de texto y código, y conservar el trabajo entre sesiones. Combinar la organización de un editor de código, la presentación del Markdown compatible con GitHub y la comodidad de edición y recuperación de borradores de un bloc de notas moderno. Diseñar una interfaz propia y diferenciada, sin replicar exactamente otras aplicaciones.

El usuario principal es un estudiante de desarrollo web que trabaja inicialmente en Windows. La aplicación debe funcionar sin conexión y preservar los archivos en formatos abiertos.

## 2. Requisitos funcionales confirmados

### 2.1 Markdown

- Abrir, crear, editar y guardar archivos Markdown (.md).
- Modo código: mostrar y editar el texto Markdown original.
- Modo visual: editar directamente el documento formateado.
- Modo dividido: edición bidireccional de la fuente y el documento visual con historial compartido.
- Cambiar de modo sin perder contenido ni cambios.
- Renderizar Markdown compatible con GitHub: encabezados, listas, tareas, enlaces, imágenes, citas, tablas, separadores y bloques de código.
- Resaltar automáticamente la sintaxis de los bloques delimitados por tres acentos graves cuando se indica un lenguaje (PHP, JavaScript, Java, HTML, CSS, etc.). Si no se conoce, mostrar texto plano.
- Barra contextual en Visual y en ambos paneles de Dividido, con o sin selección. Conservar el Markdown original y aplicar los cambios por rangos.

### 2.2 Edición de otros archivos

- Abrir, visualizar, modificar y guardar PHP, HTML, CSS, JavaScript, Java y texto plano.
- Como ampliación natural, admitir JSON, XML, y otros formatos de texto compatibles.
- Detectar el lenguaje por la extensión y aplicar resaltado de sintaxis.
- No ejecutar código, instalar compiladores, incorporar terminal ni convertir la aplicación en un IDE.
- Mantener la codificación y los saltos de línea de los archivos cuando sea posible.

### 2.3 Organización y almacenamiento

- Explorador lateral de archivos y carpetas, y apertura de varios documentos mediante pestañas.
- Biblioteca personal de notas gestionada por la aplicación mediante archivos .md reales en una carpeta local.
- Permitir abrir archivos y carpetas externas sin importarlos ni copiarlos innecesariamente.
- Crear, renombrar y organizar documentos dentro de la biblioteca.
- Guardado automático de notas de biblioteca; para archivos externos, conservar los borradores sin sobrescribir el original hasta que el usuario guarde explícitamente.
- Funcionamiento local sin Internet. No exigir cuentas ni servicios externos.

### 2.4 Recuperación de sesión

- Restaurar documentos abiertos, orden de pestañas y documento activo tras reiniciar.
- Conservar cambios sin guardar, incluidas notas nuevas sin nombre.
- Diferenciar persistencia de borradores y escritura en el archivo original.
- Restaurar, cuando sea viable, posición del cursor, desplazamiento y modo de edición.
- Gestionar recuperación tras un cierre inesperado y evitar sobrescrituras silenciosas si un archivo externo cambió desde que se abrió.
- Permitir descartar un borrador de forma explícita.

## 3. Propuestas de interfaz (pendientes de validación)

- Explorador lateral colapsable; barra de pestañas; editor central; selector discreto de modos; barra de estado con lenguaje y estado de guardado.
- Diseño original, limpio, compacto, legible y accesible, con temas claro y oscuro.
- Menú contextual de formato y atajos de teclado habituales.
- Indicador inequívoco de cambios pendientes y errores de guardado.
- Más adelante: buscador global, recientes, botón para copiar bloques de código, selector de lenguaje para bloques y personalización de temas.
- No incluir aún vista previa ejecutable de HTML, sincronización en la nube, integración Git, plugins ni colaboración: no son requisitos confirmados.

## 4. Propuesta técnica (no definitiva)

Stack candidato: Electron + React + TypeScript + Vite. Permite reutilizar conocimientos de desarrollo web y acceder al sistema de archivos local. Evaluar también Tauri si reduce el consumo de recursos de manera significativa para este caso, considerando su complejidad adicional. Justificar la decisión antes de empezar.

- Editor de código: Monaco Editor o CodeMirror 6. Comparar consumo, cobertura de lenguajes y conveniencia para Markdown.
- Editor visual Markdown: evaluar Tiptap, Milkdown o una alternativa que permita editar y serializar Markdown con soporte suficiente para tablas, tareas y bloques de código.
- Vista previa: parser Markdown con soporte GFM y resaltado mediante Shiki u otra alternativa.
- Capa de archivos independiente de la interfaz, con API limitada para abrir, leer y guardar; si se elige Electron, usar aislamiento de contexto, sandbox y puente IPC validado; nunca exponer acceso arbitrario al sistema de archivos o habilitar Node.js en contenido renderizado.
- No tratar Markdown, HTML o código local como contenido confiable: sanitizar la vista previa, bloquear scripts y accesos no autorizados.
- Separar almacenamiento de preferencias y sesión, borradores y archivos reales. Escrituras atómicas cuando sea viable; recuperación de errores y conflictos.
- El Markdown original es la fuente de verdad. Evitar pérdidas durante la conversión visual: probar ida y vuelta; preservar construcciones no compatibles o mantenerlas editables en modo código. No reescribir todo el archivo por cambios de modo si no hubo edición.

## 5. Fases propuestas

### Fase 0 — Diseño técnico
- Inspeccionar repositorio y herramientas disponibles.
- Confirmar stack, definir estructura de módulos y contrato del modelo de documento.
- Preparar estrategia de persistencia, seguridad y pruebas de Markdown.
- Proponer un diseño visual propio y un plan de hitos; pedir aclaraciones solo cuando una decisión impacte el producto.

### Fase 1 — Base de escritorio y archivos
- Inicializar el proyecto y su proceso de desarrollo.
- Explorador de archivos, pestañas, crear/abrir/editar/guardar y Guardar como.
- Resaltado de sintaxis en archivos soportados.
- Mostrar estados de guardado, errores y cambios pendientes.
- Verificar funcionamiento local.

### Fase 1.1 — Interfaz y grupos de edición

El boceto y la segunda referencia sitúan la marca VNP y el menú a la izquierda de la barra de ventana, el árbol de archivos en el lateral y una fila de pestañas con botón de creación en cada grupo.

- Combinar divisiones horizontales y verticales por arrastre y ajustar cada proporción con el separador.
- Editar documentos diferentes en paralelo, mover pestañas entre grupos y unir grupos conservando sus documentos.
- Mostrar iconos según extensión, controles de ventana, temas claro y oscuro y estado del documento activo.
- Restaurar orden, selección por grupo, grupo activo, divisiones, tamaño y visibilidad del explorador y tema. Migrar las sesiones anteriores conservando los borradores archivados.
- Verificar con el ejecutable de Windows los flujos de la Fase 1 y una sesión de tres grupos tras reiniciar. Comparar arranque y memoria en las mismas condiciones que la línea base.
- La Fase 2 incorpora la edición visual y la barra flotante contextual.

### Fase 2 — Markdown

Tras evaluar Milkdown con GFM, se conserva el documento de CodeMirror como fuente única y se utiliza el árbol de remark con posiciones para editar por rangos. Ambos modos de representación comparten el mismo renderizado seguro. Cada grupo persiste su modo y las instalaciones nuevas usan tema oscuro por defecto.

La verificación incluye cambio de modos con comparación de bytes, imágenes relativas, bloques con metadatos, formato contextual, deshacer, selector de lenguaje, copiado y dos grupos con modos diferentes. El recorrido de escritorio anterior sigue cubriendo recuperación, conflictos y distribución.
- Editor fuente y vista previa GFM.
- Modo dividido sincronizado.
- Bloques de código con selección de lenguaje y resaltado.
- Incorporar edición visual y menú contextual.
- Probar que tablas, imágenes relativas, enlaces y bloques de código sobreviven a los cambios de modo.
- No entregar como terminada la fase si la conversión visual elimina contenido.

### Mejora de grupos previa a la Fase 3

- Arrastrar una pestaña o un archivo del explorador a cualquiera de los cuatro bordes para dividir el grupo, con previsualización y selección por distancia relativa en esquinas. Soltar en el centro para abrir o mover.
- Conservar la edición, los cambios pendientes y el modo de la pestaña que se mueve. Verificar el historial durante el movimiento y la distribución al reiniciar.

### Fase 3 — Biblioteca y recuperación

- Elegir y cambiar la carpeta local. Crear, mover, renombrar y eliminar con confirmación notas Markdown y carpetas. Buscar notas por nombre y contenido.
- Autoguardar las notas de biblioteca. Identificar los archivos externos, con guardado explícito, y los borradores recuperables.
- Borradores recuperables de documentos externos y sin nombre.
- Restauración de sesión y gestión de conflictos.
- Pruebas de cierre normal, terminación inesperada y errores de escritura.
- Migrar la sesión de las fases anteriores a almacenamiento incremental en SQLite y comprobar la reversión de transacciones fallidas.

### Ajuste de grupos previo a la Fase 4

- Crear grupos exclusivamente por arrastre a los bordes. Conservar la previsualización, la unión y el modo Dividido de Markdown. Retirar grupos vacíos salvo el último, también al restaurar.

### Fase 4 — Refinamiento y distribución de la candidata

- Revisar atajos, foco, accesibilidad y temas. Medir arranque y memoria, con pruebas adicionales de documentos grandes, varias pestañas y grupos.
- Verificar recuperación, cambio de versión, conflictos de escritura y uso sin conexión. Mantener el formato de sesión y la carpeta de perfil.
- Generar instalador NSIS por usuario y ZIP para Windows x64 con Electron incluido. Documentar uso, verificación y limitaciones en README.md.
- Reservar la publicación definitiva para aprobación expresa. Validar firma e instalación en un equipo limpio antes de distribuir.

### Fase 4.1 — Experiencia de edición y menús

- Sustituir la hamburguesa por File, Edit, View y Help. Conservar el resto de la interfaz y la creación de grupos exclusivamente por arrastre.
- Mostrar formatos activos, selector de texto normal y H1 a H6, enlaces, listas y formatos para escritura posterior. Conservar foco y selección y ajustar la barra a la ventana.
- Compartir el documento y el historial de CodeMirror entre fuente y edición visual. Mantener el aislamiento, las referencias protegidas y el uso local.
- Probar menús por teclado y ratón, edición en ambos sentidos, guardado múltiple, recuperación y rendimiento. Regenerar instalador y ZIP de la candidata sin publicar la edición definitiva.

### Fase 4.2 — Selector de encabezados y temas

- Anclar el desplegable a la barra flotante sin modificar sus dimensiones, la selección ni el desplazamiento del editor. Adaptar la apertura inferior o superior al espacio de la ventana.
- Centralizar seis temas predefinidos y sus colores. Compartir la paleta con CodeMirror y Shiki. Conservar Visual Dark de inicio y migrar la preferencia clara u oscura anterior.
- Crear, modificar, restablecer, duplicar, renombrar y eliminar paletas personales. Previsualizar, validar y guardar JSON sin conexión.

### Fase 5 — Validación y publicación

- Auditar dependencias y acceso a disco, comprobar la recuperación tras fallos y los cambios de tema y grupo. Medir el rendimiento del ejecutable.
- Separar la instalación estable de los registros de RC 1 y RC 2. Evitar la eliminación recursiva. Comprobar instalación por usuario, actualización y desinstalación con archivos testigo y perfil temporal.
- Preparar instalador NSIS y ZIP para Windows x64, notas de versión y sumas SHA-256. Etiquetar y publicar 1.0.0 únicamente tras superar las comprobaciones, conservando la visibilidad del repositorio.

## 6. Criterios de aceptación mínimos

1. Abrir un .php, modificarlo, guardarlo y comprobar el contenido en otro editor.
2. Abrir un .md con tabla, listas, enlaces y un bloque PHP; mostrar los elementos correctamente y resaltar el código.
3. Aplicar negrita desde el menú contextual y comprobar que el archivo contiene Markdown válido.
4. Cambiar entre modos sin perder contenido, incluyendo una construcción no soportada por el editor visual.
5. Cerrar y reabrir con un documento sin nombre y un archivo externo modificado: ambos borradores se conservan; el archivo externo permanece intacto.
6. Si un archivo externo cambia en el disco mientras hay un borrador, mostrar el conflicto antes de sobrescribir.
7. Crear una nota en la biblioteca, abrir su archivo .md fuera de la aplicación y verificar que no depende de un formato propietario.
8. Usar la aplicación desconectada de Internet.
9. Abrir código y Markdown con etiquetas script sin ejecutar contenido arbitrario.
10. Ejecutar pruebas automatizadas y comprobar el flujo de arranque, edición, guardado y recuperación.

## 7. Decisiones y objetivos

- Electron, React, TypeScript, Vite, CodeMirror 6, remark, Shiki y SQLite integrado.
- El usuario elige la carpeta de biblioteca y puede cambiarla desde el lateral.
- Al cerrar una pestaña modificada se puede guardar, conservar el borrador, descartar o cancelar. Los conflictos de disco detienen el autoguardado y permiten guardar una copia.
- Comparaciones de arranque y memoria privada con los perfiles temporales documentados en README.md.

## 8. Prompt inicial para Codex

Lee este documento completo y úsalo como fuente de requisitos. Inspecciona primero el repositorio y sus instrucciones. No asumas decisiones pendientes ni añadas funcionalidades fuera de alcance.

Realiza la Fase 0: compara brevemente las alternativas técnicas propuestas, justifica el stack, identifica riesgos (conversión Markdown bidireccional, archivos locales, persistencia segura, rendimiento) y presenta una arquitectura modular y un plan de implementación verificable. Si hay una decisión de producto imprescindible, haz una pregunta concreta. No implementes todavía toda la aplicación.

Cuando apruebe el plan, ejecuta una fase a la vez. Mantén nombres descriptivos, código mantenible, dependencias justificadas y pruebas automatizadas. Verifica cada cambio antes de afirmar que funciona. Documenta cómo arrancar y probar el proyecto, qué queda pendiente y qué decisiones técnicas has tomado. No ejecutes código de documentos abiertos ni sobrescribas archivos del usuario sin autorización.
