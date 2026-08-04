/**
 * @file server.js
 * @description Punto de entrada y servidor HTTP Express para la API REST de AURA.
 * Inicializa la configuración de entorno, aplica defensas HTTP (CORS restringido,
 * deshabilitación de `X-Powered-By`, límite de Payload JSON 100KB, saneamiento),
 * monta los routers REST y conmuta entre el modo demostrativo y SQL Server.
 */
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
dotenv.config({ path: path.join(__dirname, '.env') });
const { normalizarEntrada } = require('./middleware/security.middleware');
const { validarConfiguracion } = require('./config');


validarConfiguracion();
const app = express();

// Solo los orígenes enumerados pueden llamar la API desde un navegador.
const origenes = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173').split(',').map((item) => item.trim());
// Oculta la tecnología del servidor para revelar menos información a atacantes.
app.disable('x-powered-by');
// CORS controla dominios, métodos y encabezados permitidos.
app.use(cors({
  origin: (origin, callback) => !origin || origenes.includes(origin)
    ? callback(null, true)
    : callback(new Error('Origen no autorizado')),
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
// Limita cada cuerpo JSON a 100 KB para reducir abusos de memoria.
app.use(express.json({ limit: '100kb', strict: true }));
// Limpia cadenas antes de ejecutar cualquier regla de negocio.
app.use(normalizarEntrada);
// Estos encabezados bloquean iframes, rastreo y permisos de dispositivos.
app.use((_req, res, next) => {
  res.set({
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-site',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Cache-Control': 'no-store'
  });
  next();
});

// El calendario institucional es información pública y se comparte entre
// el modo demostrativo y el modo conectado a SQL Server.
app.use('/api/calendario', require('./routes/calendario.routes'));

// El modo demo usa memoria; el modo institucional usa controladores y SQL Server.
if (process.env.DEMO_MODE === 'true') {
  app.use('/api', require('./routes/demo.routes'));
} else {
  require('./database');
  app.use(require('./middleware/audit.middleware').auditarMutaciones);
  app.use('/api/auth', require('./routes/auth.routes'));
  app.use('/api/usuarios', require('./routes/usuarios.routes'));
  app.use('/api/aulas', require('./routes/aulas.routes'));
  app.use('/api/asignaciones', require('./routes/asignaciones.routes'));
  app.use('/api/prestamos', require('./routes/prestamos.routes'));
  app.use('/api/reportes', require('./routes/reportes.routes'));
  app.use('/api/configuracion', require('./routes/configuracion.routes'));
}

// Ruta mínima de salud para saber que el proceso está respondiendo.
app.get('/', (req, res) => {
  res.json({ mensaje: 'API de AURA funcionando ✅' });
});

// Toda URL no registrada termina aquí con un 404 uniforme.
app.use((req, res) => res.status(404).json({ mensaje: 'Ruta no encontrada' }));
// Última barrera: traduce errores internos a mensajes seguros para el cliente.
app.use((error, _req, res, _next) => {
  void _next;
  console.error(error.message);
  const status = error.type === 'entity.too.large' ? 413 : error.message === 'Origen no autorizado' ? 403 : 500;
  res.status(status).json({
    mensaje: status === 413 ? 'La solicitud excede el tamaño permitido' : status === 403 ? 'Origen no autorizado' : 'Error interno del servidor'
  });
});

// Solo abre el puerto cuando el archivo se ejecuta directamente, no durante pruebas.
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  // Conecta primero la persistencia y solo después abre el puerto HTTP.
  const iniciar = async () => {
    if (process.env.DEMO_MODE !== 'true') {
      await require('./database').conectar();
    }
    app.listen(PORT, () => {
      console.log(`Servidor corriendo en http://localhost:${PORT}`);
    });
  };

  iniciar().catch(() => {
    console.error('No fue posible iniciar la API. Revise la configuración y la base de datos.');
    process.exitCode = 1;
  });
}

module.exports = app;
