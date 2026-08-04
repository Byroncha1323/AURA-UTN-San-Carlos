/**
 * Auditor de documentación interna de AURA.
 * Recorre únicamente código propio y exige una explicación antes de cada
 * función declarada. No revisa dependencias porque pertenecen a otros autores.
 */
const fs = require('node:fs');
const path = require('node:path');

const raiz = path.resolve(__dirname, '..');
const extensiones = new Set(['.js', '.jsx']);
const ignoradas = new Set(['node_modules', 'dist']);

/** Recorre una carpeta y devuelve los archivos JavaScript que pertenecen a AURA. */
function recorrer(carpeta) {
  const encontrados = [];
  for (const entrada of fs.readdirSync(carpeta, { withFileTypes: true })) {
    if (ignorar(entrada.name)) continue;
    const destino = path.join(carpeta, entrada.name);
    if (entrada.isDirectory()) encontrados.push(...recorrer(destino));
    else if (extensiones.has(path.extname(entrada.name))) encontrados.push(destino);
  }
  return encontrados;
}

/** Separa en una función la regla de exclusión para que sea fácil ampliarla. */
function ignorar(nombre) {
  return ignoradas.has(nombre);
}

/** Reconoce funciones normales y funciones flecha guardadas en una constante. */
function esFuncion(linea) {
  return /^\s*(?:export\s+default\s+)?(?:async\s+)?function\s+/.test(linea)
    || /^\s*(?:export\s+)?const\s+[A-Za-z0-9_]+\s*=\s*(?:async\s*)?(?:\([^;]*\)|[A-Za-z0-9_]+)\s*=>/.test(linea);
}

/** Busca hacia arriba el primer contenido real y comprueba si cierra un comentario. */
function tieneComentarioPrevio(lineas, indice) {
  let anterior = indice - 1;
  while (anterior >= 0 && lineas[anterior].trim() === '') anterior -= 1;
  return anterior >= 0 && /(\*\/|^\s*\/\/|^\s*\*)/.test(lineas[anterior]);
}

/** Convierte una ruta absoluta a una ruta corta que pueda localizarse en el proyecto. */
function rutaVisible(archivo) {
  return path.relative(raiz, archivo).replaceAll('\\', '/');
}

/** Ejecuta la auditoría y termina con error si una función quedó sin explicación. */
function auditar() {
  const archivos = ['src', 'server'].flatMap((carpeta) => recorrer(path.join(raiz, carpeta)));
  const faltantes = [];
  let lineasTotales = 0;
  let comentarios = 0;

  for (const archivo of archivos) {
    const lineas = fs.readFileSync(archivo, 'utf8').split(/\r?\n/);
    lineasTotales += lineas.length;
    comentarios += lineas.filter((linea) => /^\s*(\/\/|\/\*|\*|\{\/\*)/.test(linea)).length;

    lineas.forEach((linea, indice) => {
      if (esFuncion(linea) && !tieneComentarioPrevio(lineas, indice)) {
        faltantes.push(`${rutaVisible(archivo)}:${indice + 1}`);
      }
    });
  }

  if (faltantes.length) {
    console.error('Funciones sin comentario explicativo:');
    faltantes.forEach((ubicacion) => console.error(`- ${ubicacion}`));
    process.exitCode = 1;
    return;
  }

  console.log(`Comentarios verificados: ${archivos.length} archivos, ${lineasTotales} líneas y ${comentarios} bloques explicativos.`);
}

auditar();
