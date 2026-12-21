# Historial de Visual NotePad

## 1.0.1 · Windows x64

- El explorador recuerda las carpetas y permite renombrar, mover, copiar, cortar, pegar y eliminar archivos y carpetas. Pide confirmación al eliminar o sobrescribir.
- Markdown incorpora un separador ajustable y navegación por enlaces internos. Los grupos respetan tamaños mínimos incluso en divisiones anidadas.
- El botón del explorador aparece a la izquierda de File. Se retiran la interfaz de Biblioteca y el acceso rápido claro/oscuro. La elección en View → Themes se guarda al aplicarla.

## 1.0.0 · Windows x64

Primera versión estable del editor local de texto, código y Markdown. La aplicación incluye Electron y funciona sin instalar Node.js.

### Edición y organización

- Modos Código, Visual y Dividido con edición en ambos sentidos, historial compartido, GFM, tareas, tablas e imágenes locales. Resaltado de bloques con Shiki.
- Formato contextual con selección o escritura posterior. El selector de texto normal y H1 a H6 conserva la posición de la barra y el foco.
- Pestañas y grupos independientes por arrastre, explorador, biblioteca de archivos Markdown con búsqueda y autoguardado, guardado manual de externos y recuperación local de borradores.
- Visual Dark por defecto, Visual Light, Midnight, Dracula, Nord y Monokai. En **View → Themes → Advanced…** puedes editar una copia, ver el resultado en directo, guardar, renombrar, duplicar, eliminar, restablecer o intercambiar temas JSON.
- La búsqueda vuelve a abrir la biblioteca si está plegada. La confirmación de borrado comprueba cambios de los archivos antes de enviarlos a la papelera.
- El cambio de pestaña o grupo activo se guarda de inmediato para restaurar el documento visible incluso tras un cierre forzado.

### Instalación y actualización

Elige el instalador por usuario o extrae el ZIP completo. Ambos comparten el perfil de Visual NotePad de la cuenta actual. Guarda una copia de la biblioteca y del perfil antes de actualizar.

**Si usaste RC 1 o RC 2**, cierra la copia antigua e instala la versión 1 por separado. El acceso nuevo se llama **Visual NotePad 1**. La instalación antigua permanece registrada. Evita ejecutar su desinstalador si comparte carpeta con documentos u otros proyectos, ya que puede borrar todo el directorio. La versión 1 utiliza un registro separado y limita la limpieza a sus propios archivos conocidos.

### Limitaciones

- Distribución sin firma digital. Windows puede mostrar una advertencia. Comprueba los SHA-256 en el archivo adjunto.
- El ZIP usa el perfil local de Windows. Los borradores se conservan sin cifrar. El análisis visual de documentos complejos puede afectar a la fluidez. Usa Código para modificar contenido protegido.
- Los diálogos nativos y el selector de color dependen de Windows. La paleta personalizada se aplica a los controles propios de la aplicación.
