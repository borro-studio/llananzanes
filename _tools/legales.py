#!/usr/bin/env python3
"""Genera las páginas legales e informativas (web/*.html) con los textos de la web actual (_original/contenido.md).
La cabecera y el pie se toman de web/casa-i.html (ejecutar casas.py antes si cambian).
De la política de cookies solo se publica el apartado 3 («Texto de la página»): el resto del documento
son instrucciones de la plantilla para el desarrollador web."""
import os, re, html
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(ROOT, "web")

PAGINAS = {
    "aviso-legal": ("/aviso-legal/", "Aviso legal", None),
    "politica-de-privacidad": ("/politica-de-privacidad/", "Política de privacidad", None),
    "politica-de-cookies": ("/politica-de-cookies/", "Política de cookies", ("# 3.- Texto de la página", "# ANEXO")),
    "condiciones-de-reserva": ("/condiciones-de-reserva/", "Condiciones de reserva", None),
    "normas-de-la-casa": ("/normas-de-la-casa/", "Normas de la casa", None),
}

def paginas_originales():
    t = open(os.path.join(ROOT, "_original", "contenido.md")).read()
    p = re.split(r"^==================== (\S+)\s*$", t, flags=re.M)
    return {p[i]: p[i + 1] for i in range(1, len(p), 2)}

def cuerpo(texto, titulo, tramo):
    a = texto.index("\n# " + titulo) + len("\n# " + titulo)
    b = texto.index("\nEl Mirador De Llananzanes\n", a)
    t = texto[a:b]
    if tramo:  # solo el trozo que va publicado (sin su propio título)
        i = t.index(tramo[0]); t = t[t.index("\n", i):t.index(tramo[1])]
    return t.strip()

def md(t):
    """Markdown sencillo de la extracción: títulos, listas y párrafos."""
    fuera, lista = [], []
    def cerrar():
        if lista: fuera.append("<ul>" + "".join(f"<li>{x}</li>" for x in lista) + "</ul>"); lista.clear()
    for linea in [l.strip() for l in t.split("\n")]:
        if not linea: continue
        txt = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", html.escape(linea.lstrip("#- ").strip(), quote=False))
        if linea.startswith("- "): lista.append(txt); continue
        cerrar()
        if linea.startswith("###"): fuera.append(f"<h3>{txt}</h3>")
        elif linea.startswith("#"): fuera.append(f"<h2>{txt}</h2>")
        else: fuera.append(f"<p>{txt}</p>")
    cerrar()
    return "\n        ".join(fuera)

# El listado de cookies del documento original es el ejemplo de la plantilla (Google Analytics); se sustituye por lo que hace esta web.
COOKIES_REALES = """En concreto, este sitio web no instala cookies propias ni de análisis o publicidad.
Para recordar dos preferencias técnicas, guarda en el propio navegador del usuario (almacenamiento local, no cookies) si ha elegido entrar con o sin sonido y si ya ha visto el aviso de temporada de invierno. Estos datos no identifican al usuario, no se envían a ningún servidor y se pueden borrar desde el navegador.
La reserva se realiza en el motor de reservas externo bookonline.pro, que aplica su propia política de cookies."""

TERCEROS_REALES = """Este sitio web no tiene contratado ningún servicio de terceros que instale cookies al navegar por él.
El único servicio externo que utiliza cookies es el motor de reservas bookonline.pro, al que se accede al pulsar «Reservar» y que aplica su propia política de cookies."""

# En su web la página estaba "en redacción": se monta con lo que ya publican el motor de reservas
# (bookonline.pro/es/property/405750: horarios, cancelación, normas) y su web anterior (cómo reservar, fianza de mascotas).
CONDICIONES = """## Cómo reservar
Puedes reservar de la forma que te resulte más cómoda:
- En línea, en nuestro sistema de reservas, donde puedes consultar la disponibilidad y el precio de cada casa.
- Por teléfono: +34 661 901 664 (Vero) o +34 660 867 462 (Dani). Estaremos encantados de ayudarte a organizar tu estancia.
## Horarios
- Entrada: de 16:00 a 22:00.
- Salida: hasta las 12:00.
## Cancelación
Cancelación flexible, si anulas 30 días antes de la entrada al alojamiento.
## Mascotas
Se admiten mascotas previa consulta y autorización. Si viajas con mascota, consúltanos antes de reservar y te informaremos de las condiciones para tu estancia.
La estancia con mascotas conlleva una fianza adicional de 150 €, sumada a la fianza general de la reserva.
## Durante la estancia
- Las casas son aptas para niños.
- No se permiten fiestas ni eventos.
- No se permite fumar en el interior.
Puedes consultar todas las normas de uso y convivencia en la página Normas de la casa."""

def ajustar(slug, t):
    if slug == "condiciones-de-reserva":
        return CONDICIONES
    if slug == "politica-de-cookies":
        a = t.index("En concreto este sitio web utiliza las siguientes cookies:")
        b = t.index("\n", t.index("NOTA IMPORTANTE:"))
        t = t[:a] + COOKIES_REALES + t[b:]
        a = t.index("Los terceros prestadores de servicios con los que hemos contratado")
        b = t.find("\n", t.index("NOTA IMPORTANTE:", a))
        t = t[:a] + TERCEROS_REALES + (t[b:] if b != -1 else "")
    return t

def enlaces(slug, h):
    if slug == "condiciones-de-reserva":
        h = h.replace("nuestro sistema de reservas", '<a href="https://bookonline.pro/es/property/405750" target="_blank" rel="noopener">nuestro sistema de reservas</a>')
        h = h.replace("la página Normas de la casa.", 'la página <a href="normas-de-la-casa.html">Normas de la casa</a>.')
        h = h.replace("+34 661 901 664 (Vero)", '<a href="tel:+34661901664">+34 661 901 664</a> (Vero)').replace("+34 660 867 462 (Dani)", '<a href="tel:+34660867462">+34 660 867 462</a> (Dani)')
    return h

def main():
    orig = paginas_originales()
    s = open(os.path.join(WEB, "casa-i.html")).read()
    cab, pie = s.split("<main>")[0], s.split("</main>")[1]
    cab = re.sub(r'<link rel="preload" as="image" href="[^"]+">\n', "", cab)
    for slug, (url, titulo, tramo) in PAGINAS.items():
        c = re.sub(r"<title>.*?</title>", f"<title>{titulo} | El Mirador de Llananzanes</title>", cab)
        c = re.sub(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{titulo} de El Mirador de Llananzanes, casas rurales en Aller (Asturias).">', c)
        main_html = f'''<main>

  <section class="legal-head tone-forest">
    <div class="wrap">
      <span class="eyebrow">Información</span>
      <h1>{titulo}</h1>
    </div>
  </section>

  <section class="legal">
    <div class="wrap">
      <div class="legal__txt">
        {enlaces(slug, md(ajustar(slug, cuerpo(orig[url], titulo, tramo))))}
      </div>
    </div>
  </section>

</main>'''
        open(os.path.join(WEB, f"{slug}.html"), "w").write(c + main_html + pie)
        print(f"{slug}.html")

if __name__ == "__main__":
    main()
