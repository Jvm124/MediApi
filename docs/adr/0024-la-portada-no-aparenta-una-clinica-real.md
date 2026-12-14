# 0024 — La portada no aparenta una clínica real

- **Fecha:** 2026-12-13
- **Estado:** aceptada.

## Contexto

En la prueba con Docker del 9 de diciembre ([ADR 0014](0014-docker-compose-con-nginx.md)) se vio que la portada tenía contenido de ejemplo, como si MediApi fuera una clínica de verdad (hallazgo 20):

- **Una dirección inventada** en el pie de página: «Av. Lima Metropolitana, Perú».
- **La imagen de un Libro de Reclamaciones** que no abría nada. En Perú, un negocio que atiende al público debe tener un Libro de Reclamaciones, físico o virtual, con los datos de la empresa (su razón social y su RUC), y guardar cada reclamo. La imagen sola aparentaba cumplirlo sin hacerlo.
- **Cinco noticias fijas en el código**, con imágenes tomadas de medios reales (EsSalud y otros), sin enlace a la nota original, y dos con el mismo título. Una de las imágenes era un AVIF con la extensión `.png`.

Al revisar la portada se vio algo más: la imagen de «Sobre nosotros» decía «HEALTHCARE Medical Care», el nombre anterior del proyecto.

MediApi es un proyecto de práctica: no hay clínica, ni dirección, ni a quién reclamar.

## Decisión

Decidido el 13 de diciembre de 2026:

- **En lugar de la dirección, el pie dice «MediApi es un proyecto de práctica: no es una clínica real»**, bajo el título «Sobre este sitio». El pie queda en dos columnas: el logo y ese aviso.
- **Sale la imagen del Libro de Reclamaciones.**
- **Sale la sección de noticias**, con el enlace «Noticias» de la barra de arriba, sus dos componentes (`NewsSection` y `NewsCarousel`), el tipo `NewsItem` y las cinco imágenes.
- **La imagen de «Sobre nosotros» se queda solo con el ícono**, sin el texto «HEALTHCARE Medical Care». El ícono no cambia: son los mismos píxeles, centrados en la misma imagen de 430 × 430.
- **Una prueba fija el pie** (`Footer.test.tsx`): tiene el aviso, y no tiene la dirección ni imágenes.

## Alternativas

- **Una dirección real.** No hay clínica, así que cualquier dirección sería inventada.
- **Quitar la dirección sin decir nada.** Se eligió el aviso: quien visita la página sabe enseguida que no puede pedir una cita de verdad.
- **Un Libro de Reclamaciones virtual de verdad**, con un formulario, un número para cada reclamo y una copia por correo. Necesita los datos de una empresa, y MediApi no envía correos.
- **Dejar la imagen de adorno.** Seguiría aparentando algo que no funciona.
- **Enlazar cada noticia a su nota original y corregir el título repetido.** Las imágenes seguirían siendo de esos medios, usadas sin su permiso.
- **Que el administrador publique las noticias desde su panel.** Es una función nueva y grande, para un contenido que la app no necesita.
- **Quitar la imagen de «Sobre nosotros».** Habría que rehacer el diseño de la sección, que tiene el texto a un lado y la imagen al otro.
- **Recortarla al tamaño del ícono.** Cambiaría cuánto espacio ocupa la imagen en la sección. Así, la portada se ve igual que antes, sin el nombre.

## Consecuencias

- **La barra de arriba tiene «Inicio» y «Sobre nosotros».** Un enlace viejo a `/#news` abre la portada arriba de todo, porque esa sección ya no existe.
- **El borrador de términos (`/terms`) sigue marcando como pendientes los datos de la clínica**, y el Libro de Reclamaciones entre ellos. Si MediApi llegara a ser una clínica real, harían falta su dirección y un Libro de Reclamaciones virtual.
