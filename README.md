# Visor de diseño · Sólo Tarimas

Visor estático para GitHub Pages, **sin servicios externos ni cuentas**. Los comentarios viajan en archivos `.json` y los consolidados viven en el propio repositorio (`comentarios.json`).

## Publicar
1. Sube el contenido de esta carpeta a un repositorio (en la raíz: `index.html`, `comentarios.json`, `css/`, `js/`, `img/`).
2. **Settings → Pages → Deploy from a branch → main / (root)**.
3. El visor queda en `https://TU-USUARIO.github.io/NOMBRE-REPO/`.

## Flujo de trabajo
**Cliente**
1. Abre la URL, escribe su nombre arriba, pulsa **Comentar** y hace clic en el punto del diseño. Cada comentario crea un pin numerado.
2. Los comentarios se guardan en su navegador (se mantienen al recargar).
3. Al terminar pulsa **Exportar** (panel derecho) y te envía el archivo `comentarios-nombre-fecha.json`.

**Tú**
1. Abre el visor, pulsa **Importar** y elige uno o varios archivos de clientes (no duplica comentarios ya cargados).
2. Revisa los pines, y marca como **resueltos** los que vayas aplicando.
3. Pulsa **Exportar**, renombra el archivo a `comentarios.json`, súbelo al repositorio sustituyendo el anterior y haz commit.
4. Desde ese momento cualquiera que abra la URL ve los comentarios consolidados (los resueltos se ocultan con el filtro «Abiertos»). Si el cliente añade más, repite el ciclo: su exportación incluye lo ya publicado más lo nuevo.

## Límites
- No hay sincronización en tiempo real: los comentarios del cliente no aparecen en tu navegador hasta que importas su archivo.
- Si el cliente borra los datos del navegador antes de exportar, pierde lo no exportado.
- Los pines van anclados por porcentaje sobre cada captura; si cambias las imágenes por otras de distinta proporción pueden desplazarse. Para actualizar el diseño, reemplaza los archivos de `img/` (mismos nombres).
- Cualquiera con la URL puede ver el diseño (repositorio público). Para restringirlo hace falta un repositorio privado con Pages (planes de pago de GitHub).
