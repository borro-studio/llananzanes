<?php
/* Sirve las páginas HTML de la carpeta /web del tema según la URL.
   Las direcciones son las mismas que en la web estática: /, /casa-i.html, /experiencias/esqui-y-nieve.html...
   Las direcciones de la web anterior redirigen (301) a las nuevas, para no perder lo que tiene Google.
   Si los archivos pesados no caben en la subida, se cambia LLN_MEDIA por otra dirección (p. ej. otro servidor). */
if (!defined('LLN_MEDIA')) define('LLN_MEDIA', get_template_directory_uri() . '/web/assets/');

// Web anterior (WordPress con Uncode) -> web nueva
const LLN_REDIRECCIONES = [
    'la-casa'                       => '/#casas',
    'la-casa/casa-i'                => '/casa-i.html',
    'la-casa/casa-ii'               => '/casa-ii.html',
    'la-casa/casa-iii'              => '/casa-iii.html',
    'experiencias'                  => '/#experiencias',
    'experiencias/sky-y-nieve'      => '/experiencias/esqui-y-nieve.html',
    'contacto'                      => '/#contacto',
    'reservar'                      => 'https://bookonline.pro/es/property/405750',
];

add_action('template_redirect', function () {
    $dir  = get_template_directory() . '/web/';
    $path = trim(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH), '/');
    $base = trim((string) parse_url(home_url(), PHP_URL_PATH), '/');      // WordPress en una subcarpeta
    if ($base !== '' && strpos($path, $base) === 0) $path = trim(substr($path, strlen($base)), '/');
    // lo que no es una página (mapa del sitio, robots, feeds...) lo sigue gestionando WordPress
    if (preg_match('#^(wp-|feed|.*\.(xml|txt|xsl)$)#', $path)) return;

    if (isset(LLN_REDIRECCIONES[$path])) {
        $a = LLN_REDIRECCIONES[$path];
        wp_redirect(strpos($a, 'http') === 0 ? $a : home_url($a), 301); exit;
    }
    // direcciones antiguas acabadas en "/" de páginas que siguen existiendo: /aviso-legal/ -> /aviso-legal.html
    $con_barra = substr(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH), -1) === '/';
    if ($path !== '' && $con_barra && is_file($dir . $path . '.html')) { wp_redirect(home_url('/' . $path . '.html'), 301); exit; }

    if ($path === '') $path = 'index.html';
    if (substr($path, -5) !== '.html') $path .= '.html';                // /casa-i -> casa-i.html
    $file = realpath($dir . $path);
    if (!$file || strpos($file, realpath($dir)) !== 0) {                 // no existe: portada con 404
        status_header(404); $file = $dir . 'index.html';
    } else status_header(200);
    $html = file_get_contents($file);
    $html = str_replace(['"../assets/', '"assets/', "url(assets/", "url(../assets/"],
                        ['"' . LLN_MEDIA, '"' . LLN_MEDIA, 'url(' . LLN_MEDIA, 'url(' . LLN_MEDIA], $html);
    header('Content-Type: text/html; charset=utf-8');
    echo $html;
    exit;
});
