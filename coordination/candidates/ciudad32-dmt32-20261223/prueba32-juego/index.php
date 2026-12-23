<?php
// Copia de prueba de Ciudad 32 con Realismo 32 (rondas 1-10).
// Lee Ciudad 32 (/jugar/ciudad32-77e0f10007c78719.html) sin cambiarlo, aplica la receta y entrega el resultado.
// No escribe nada en el servidor. ?diag=1 muestra un resumen en JSON.
declare(strict_types=1);
header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-store');

function falla(string $m): void {
  http_response_code(500);
  header('Content-Type: text/plain; charset=utf-8');
  echo 'Copia de prueba de Ciudad 32: ' . $m . PHP_EOL;
  exit;
}
function sha32(string $t): string { return 'sha256-' . base64_encode(hash('sha256', $t, true)); }
function cuenta(string $h, string $a): int { return $a === '' ? 0 : substr_count($h, $a); }
function reemplazaUna(string $h, string $a, string $n): string {
  $p = strpos($h, $a);
  return $p === false ? $h : substr($h, 0, $p) . $n . substr($h, $p + strlen($a));
}
// Scripts en línea (sin src), como SCRIPT_RE de realismo32.py: [inicio del cuerpo, largo].
function scripts32(string $h): array {
  $out = []; $i = 0;
  while (($p = strpos($h, '<script', $i)) !== false) {
    $c = strpos($h, '>', $p);
    if ($c === false) break;
    $tag = substr($h, $p, $c - $p);
    $f = strpos($h, '</script>', $c + 1);
    if ($f === false) break;
    if (!preg_match('~[^A-Za-z0-9_]src=~', $tag)) $out[] = [$c + 1, $f - $c - 1];
    $i = $f + 9;
  }
  return $out;
}

// Receta en texto: bloques separados por líneas que empiezan con @@32 (ver hacer_receta.py).
function receta32(string $t): ?array {
  if (substr($t, 0, 5) !== '@@32 ' || strpos($t, "\n@@32 FIN") === false) return null;
  $r = ['cambios' => [], 'opcionales' => [], 'prueba' => [], 'texturas' => [], 'puente' => '', 'carpeta' => ''];
  $trozos = explode("\n@@32 ", substr($t, 5));
  $pend = null;
  foreach ($trozos as $tr) {
    $n = strpos($tr, "\n");
    $tipo = $n === false ? $tr : substr($tr, 0, $n);
    $val = $n === false ? '' : substr($tr, $n + 1);
    if ($tipo === 'CAMBIO' || $tipo === 'OPCIONAL' || $tipo === 'PRUEBA') $pend = [$tipo, $val];
    elseif ($tipo === 'NUEVO' && $pend) { $k = ['CAMBIO' => 'cambios', 'OPCIONAL' => 'opcionales', 'PRUEBA' => 'prueba'][$pend[0]]; $r[$k][] = [$pend[1], $val]; $pend = null; }
    elseif ($tipo === 'PUENTE') $r['puente'] = $val;
    elseif ($tipo === 'CARPETA') $r['carpeta'] = $val;
    elseif ($tipo === 'TEXTURA') { $p = explode(' ', $val); if (count($p) !== 3) return null; $r['texturas'][$p[0]] = [$p[1], (int)$p[2]]; }
    elseif (substr($tipo, 0, 3) === 'FIN') break;
    else return null;
  }
  return count($r['cambios']) ? $r : null;
}

// Desde el 17 dic 2026 /jugar/index.html abre otro juego; Ciudad 32 (Atlas) sigue en este archivo versionado.
$fuente = __DIR__ . '/../../jugar/ciudad32-77e0f10007c78719.html';
$crudo = '';
$partes_sha = [];
for ($i = 1; is_file(__DIR__ . "/receta-$i.txt"); $i++) { $t = (string)file_get_contents(__DIR__ . "/receta-$i.txt"); $crudo .= $t; $partes_sha[] = substr(hash('sha256', $t), 0, 12); }
$r = receta32($crudo);
if (!$r) falla('no pude leer la receta.');
$html = @file_get_contents($fuente);
if (!is_string($html) || $html === '') falla('no pude leer el juego.');
$diag = ['origen_bytes' => strlen($html), 'receta_sha' => hash('sha256', $crudo), 'partes' => $partes_sha, 'php' => PHP_VERSION];

if (strpos($html, 'Realismo 32') !== false) falla('el juego ya trae el parche.');
if (!preg_match('~<meta http-equiv="Content-Security-Policy" content="([^"]*)"~', $html, $csp)) falla('no encontré la CSP.');
foreach ($r['cambios'] as [$a, $n]) if (cuenta($html, $a) !== 1) falla('un ancla no está una sola vez; el juego cambió.');

$objetivo = null;
foreach (scripts32($html) as $s) if (strpos(substr($html, $s[0], $s[1]), $r['cambios'][0][0]) !== false) { $objetivo = $s; break; }
if (!$objetivo) falla('no encontré el script principal.');
$cuerpo = substr($html, $objetivo[0], $objetivo[1]);
$viejo = sha32($cuerpo);
if (strpos($csp[1], $viejo) === false) falla('el hash del script no está en la CSP.');
foreach ($r['cambios'] as [$a, $n]) {
  if (strpos($cuerpo, $a) === false) falla('un ancla quedó fuera del script principal.');
  $cuerpo = reemplazaUna($cuerpo, $a, $n);
}
$extra = 0;
foreach ($r['opcionales'] as [$a, $n]) if (cuenta($html, $a) === 1 && cuenta($cuerpo, $a) === 1) { $cuerpo = reemplazaUna($cuerpo, $a, $n); $extra++; }
$nuevo = sha32($cuerpo);
$html = substr($html, 0, $objetivo[0]) . $cuerpo . substr($html, $objetivo[0] + $objetivo[1]);
$html = reemplazaUna($html, $viejo, $nuevo);
$diag['cambios'] = count($r['cambios']); $diag['opcionales'] = $extra;

// Puente IA32
$frag = $r['puente'];
if (preg_match('~^<script>(.*)</script>$~sD', $frag, $m) && cuenta($html, '</html>') === 1 && strpos($html, 'ia32.puente.v1') === false) {
  $html = reemplazaUna($html, '</html>', $frag . '</html>');
  $html = reemplazaUna($html, 'script-src ', "script-src '" . sha32($m[1]) . "' ");
  $diag['puente'] = true;
} else $diag['puente'] = false;

// Texturas fuera del HTML (misma regla que externalizar() en realismo32.py)
$hechas = []; $quedan = [];
foreach ($r['texturas'] as $id => [$archivo, $tam]) {
  $ab = '<template id="' . $id . '">';
  if (cuenta($html, $ab) !== 1) { $quedan[$id] = 'no está una vez'; continue; }
  $p = strpos($html, $ab) + strlen($ab);
  $f = strpos($html, '</template>', $p);
  $dentro = $f === false ? '' : substr($html, $p, $f - $p);
  if (!preg_match('~^data:image/(?:webp|jpeg);base64,([A-Za-z0-9+/=]+)$~D', $dentro, $b)) { $quedan[$id] = 'no está una vez'; continue; }
  $datos = base64_decode($b[1], true);
  if ($datos === false) { $quedan[$id] = 'contenido distinto'; continue; }
  $partes = explode('.', $archivo); $corto = $partes[count($partes) - 2];
  if (strpos(hash('sha256', $datos), $corto) === 0) $prueba = 'sha256';
  elseif (strlen($datos) === $tam) $prueba = 'tamaño';
  else { $quedan[$id] = 'contenido distinto'; continue; }
  $html = substr($html, 0, $p) . $r['carpeta'] . $archivo . substr($html, $f);
  $hechas[$id] = $prueba;
}
$diag['texturas_fuera'] = count($hechas); $diag['texturas_dentro'] = $quedan;

// Solo para la copia de prueba: rutas relativas apuntan al juego en /jugar/ y los saltos internos se quedan aquí.
if (!empty($r['prueba'])) {
  $antes = [];
  foreach (scripts32($html) as $s) $antes[] = sha32(substr($html, $s[0], $s[1]));
  $rutas = 0;
  foreach ($r['prueba'] as [$a, $n]) { $k = cuenta($html, $a); if ($k > 0) { $html = str_replace($a, $n, $html); $rutas += $k; } }
  $despues = [];
  foreach (scripts32($html) as $s) $despues[] = sha32(substr($html, $s[0], $s[1]));
  if (count($antes) !== count($despues)) falla('cambió el número de scripts.');
  foreach ($antes as $i => $h) if ($h !== $despues[$i]) $html = reemplazaUna($html, $h, $despues[$i]);
  $html = reemplazaUna($html, '<meta charset="utf-8">', '<meta charset="utf-8"><meta name="robots" content="noindex,nofollow">');
  $diag['rutas_prueba'] = $rutas;
}

// Comprobación final: cada script en línea tiene su hash en la CSP.
preg_match('~<meta http-equiv="Content-Security-Policy" content="([^"]*)"~', $html, $csp2);
$faltan = 0;
foreach (scripts32($html) as $s) if (strpos($csp2[1] ?? '', sha32(substr($html, $s[0], $s[1]))) === false) $faltan++;
if ($faltan) falla("$faltan scripts quedaron sin hash en la CSP.");
$diag['scripts'] = count(scripts32($html));
$diag['resultado_bytes'] = strlen($html);

if (($_GET['diag'] ?? '') === '1') {
  header('Content-Type: application/json; charset=utf-8');
  echo json_encode($diag, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
  exit;
}
header('Content-Type: text/html; charset=utf-8');
echo $html;
