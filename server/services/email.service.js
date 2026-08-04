/**
 * @file email.service.js
 * @description Servicio de envío de correos electrónicos institucionales para AURA.
 * Utiliza Nodemailer para la comunicación mediante servidor SMTP configurado, enviando
 * enlaces seguros y temporales para la recuperación de contraseñas de usuarios.
 */
const nodemailer = require('nodemailer');

/**
 * Envía una notificación de recuperación de contraseña con token temporal.
 * @param {Object} params - Datos del destinatario y token.
 * @param {string} params.correo - Correo institucional del usuario.
 * @param {string} params.nombre - Nombre del usuario.
 * @param {string} params.token - Token único de recuperación (JWT temporal).
 * @throws {Error} Si las variables SMTP del entorno no están configuradas.
 */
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
