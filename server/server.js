/**
 * Composición de la API: valida configuración, instala defensas HTTP, selecciona
 * modo demostrativo o SQL Server y registra las rutas de AURA.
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

const origenes = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173').split(',').map((item) => item.trim());
app.disable('x-powered-by');
app.use(cors({
  origin: (origin, callback) => !origin || origenes.includes(origin)
    ? callback(null, true)
    : callback(new Error('Origen no autorizado')),
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '100kb', strict: true }));
app.use(normalizarEntrada);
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
}

app.get('/', (req, res) => {
  res.json({ mensaje: 'API de AURA funcionando ✅' });
});

app.use((req, res) => res.status(404).json({ mensaje: 'Ruta no encontrada' }));
app.use((error, _req, res, _next) => {
  void _next;
  console.error(error.message);
  const status = error.type === 'entity.too.large' ? 413 : error.message === 'Origen no autorizado' ? 403 : 500;
  res.status(status).json({
    mensaje: status === 413 ? 'La solicitud excede el tamaño permitido' : status === 403 ? 'Origen no autorizado' : 'Error interno del servidor'
  });
});

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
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
