/**
 * Servicio de correo de recuperacin.
 *
 * Construye y enva un enlace temporal usando las variables SMTP del entorno.
 * Si el SMTP no est configurado, la API informa el problema sin exponer
 * secretos ni confirmar datos sensibles de una cuenta.
 */
const nodemailer = require('nodemailer');

// Crea el transporte solo al enviar, usando las variables SMTP del entorno.
const enviarRecuperacion = async ({ correo, nombre, token }) => {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, FRONTEND_URL } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD) {
    throw new Error('El servicio de correo institucional no está configurado');
  }
  const transporte = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT || 587),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASSWORD }
  });
  const enlace = `${FRONTEND_URL || 'http://localhost:5173'}/restablecer?token=${encodeURIComponent(token)}`;
  await transporte.sendMail({
    from: SMTP_USER,
    to: correo,
    subject: 'Recuperación de acceso a AURA',
    text: `Hola ${nombre}. Para restablecer su contraseña visite: ${enlace}. El enlace vence en 15 minutos.`
  });
};

module.exports = { enviarRecuperacion };
