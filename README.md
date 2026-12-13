# El Regalo de Medianoche — Diana Final Edition

El sitio estático está en la rama `gh-pages`. La primera carta es parte de la experiencia pública. La segunda carta permanece en `private/secret-letter.json` en el equipo local. El contenido de esa carpeta y las credenciales antiguas se excluyen de Git. Pages no usa servidor propio ni credenciales privadas.

## Publicación automática preparada

GitHub Pages puede publicar un artefacto de GitHub Actions. El workflow toma el sitio de `gh-pages`, copia solo cinco archivos públicos y agrega la carta únicamente al llegar a **25 de diciembre de 2026 a las 00:00:00, hora de Bolivia** (`04:00:00 UTC`). Verifica la hora del runner cada vez que se ejecuta, incluso manualmente. No crea un commit con la carta. Después del despliegue el JSON tendrá una URL pública y podrá descargarse directamente.

### Pasos manuales pendientes

1. Sube los cambios de `gh-pages` solo después de revisar su diff. En la rama predeterminada `main`, incorpora únicamente `.github/workflows/pages-midnight.yml` y `scripts/build-pages.cjs`. GitHub ejecuta los horarios desde la rama predeterminada.
2. Cuando autorices cargar el contenido, ve a **Settings → Secrets and variables → Actions → New repository secret**. Crea `MIDNIGHT_LETTER_JSON` con el JSON completo del archivo local privado. Pégalo directamente en GitHub. El secreto permite almacenar hasta 48 KB y el workflow lo recibe solo en el paso habilitado después del corte. La página sigue leyendo la primera carta sin ese secreto.
3. En **Settings → Pages → Build and deployment → Source**, selecciona **GitHub Actions**. Conserva `gh-pages` como origen de los archivos: el workflow la descarga. Si el entorno `github-pages` restringe las ramas, permite solo `main` para este workflow y evita una aprobación manual si quieres que el disparo programado pueda completar el despliegue.
4. Ejecuta **Actions → GitHub Pages · Medianoche → Run workflow** desde `main` con **ensayo** activado. Este modo comprueba el artefacto sin carta y sin desplegar. Para probar también el despliegue antes de Navidad, desactiva **ensayo**, ejecuta el workflow y confirma que la página carga y que `secret-letter.json` devuelve 404. Una vez pasada la fecha, si la ejecución programada se demora o falla, puedes ejecutar el mismo workflow manualmente con **ensayo** desactivado.
5. Después de publicar, desactiva el horario anual si ya no lo necesitas. Conserva tanto el secreto como la configuración si necesitas reconstruir el sitio con la carta incluida. La compilación posterior al corte falla si falta el secreto para evitar reemplazar el sitio con una publicación incompleta.

Los intentos se programan a las 00:00, 00:07, 00:17 y 00:37 de Bolivia. GitHub puede retrasar o descartar ejecuciones, sobre todo a la hora en punto. El despliegue y el CDN también toman tiempo. No se puede garantizar la disponibilidad a las 00:00:00. En repositorios públicos, GitHub puede inhabilitar el horario tras 60 días sin actividad. [Horarios](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) · [Secrets](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets) · [Pages con Actions](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

## Cuenta regresiva y alcance de la privacidad

La cuenta regresiva usa una fecha absoluta con desplazamiento UTC−4, de modo que la zona configurada en el dispositivo no cambia el instante anunciado. El reloj del dispositivo sí afecta lo que se muestra. Adelantarlo puede anticipar el mensaje de espera, pero no entrega un archivo que todavía no existe. Después de medianoche la interfaz consulta el JSON sin reutilizar una respuesta anterior y mantiene el sobre cerrado si falta, no se puede leer o es inválido. Pages no impone un control de acceso una vez publicado.

