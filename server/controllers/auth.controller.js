/**
 * @file auth.controller.js
 * @description Controlador de autenticación y seguridad de usuarios en AURA.
 * Maneja el inicio de sesión con JWT, hashing bcrypt de contraseñas, validación de
 * dominio institucional `@utn.ac.cr`, solicitudes de recuperación de contraseña y cambio seguro.
 */
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const sequelize = require('../database');
const { QueryTypes } = require('sequelize');
const { correoInstitucional, contrasenaSegura, responderErrores, responderErrorInterno } = require('../utils/validation');
const { enviarRecuperacion } = require('../services/email.service');
const { registrarLoginExitoso } = require('../middleware/security.middleware');


/**
 * POST /api/auth/login
 * Normaliza el correo, busca una cuenta activa, compara el hash bcrypt y genera
 * un JWT con identidad y rol. Usa un mensaje genérico para no revelar cuentas.
 */
const login = async (req, res) => {
  const { correo, contrasena } = req.body;
  if (responderErrores(res, [
    correo && !correoInstitucional(correo) && 'Debe utilizar un correo institucional @utn.ac.cr.',
    contrasena && typeof contrasena !== 'string' && 'La contraseña no tiene un formato válido.'
  ])) return;

  if (!correo || !contrasena) {
    return res.status(400).json({ mensaje: 'Correo y contraseña son requeridos' });
  }

  try {
    const usuarios = await sequelize.query(
      `SELECT id_usuario, nombre, apellido, correo, rol, contrasena_hash
       FROM Usuarios WHERE correo = :correo AND estado = 'activo'`,
      { replacements: { correo }, type: QueryTypes.SELECT }
    );

    if (usuarios.length === 0) {
      return res.status(401).json({ mensaje: 'Credenciales inválidas' });
    }

    const usuario = usuarios[0];
    const passwordValida = await bcrypt.compare(contrasena, usuario.contrasena_hash);

    if (!passwordValida) {
      return res.status(401).json({ mensaje: 'Credenciales inválidas' });
    }

    const token = jwt.sign(
      {
        id: usuario.id_usuario,
        nombre: usuario.nombre,
        apellido: usuario.apellido,
        rol: usuario.rol
      },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    registrarLoginExitoso(req);
    res.json({
      mensaje: 'Login exitoso',
      token,
      usuario: {
        id: usuario.id_usuario,
        nombre: usuario.nombre,
        apellido: usuario.apellido,
        correo: usuario.correo,
        rol: usuario.rol
      }
    });
  } catch (error) {
    responderErrorInterno(res, 'Error en el servidor', error);
  }
};

/**
 * POST /api/auth/recuperar-contrasena
 * Genera un token temporal de un solo uso y solicita su envío por correo. La
 * respuesta pública es idéntica exista o no la cuenta para impedir enumeración.
 */
const recuperarContrasena = async (req, res) => {
  const { correo } = req.body;
  if (correo && !correoInstitucional(correo)) {
    return res.status(422).json({ mensaje: 'Debe utilizar un correo institucional @utn.ac.cr.' });
  }

  if (!correo) {
    return res.status(400).json({ mensaje: 'Correo es requerido' });
  }

  try {
    const usuarios = await sequelize.query(
      `SELECT id_usuario, nombre FROM Usuarios WHERE correo = :correo AND estado = 'activo'`,
      { replacements: { correo }, type: QueryTypes.SELECT }
    );

    // Respuesta genérica por seguridad (no revelar si existe el correo)
    if (usuarios.length === 0) {
      return res.json({ mensaje: 'Si el correo existe, recibirás instrucciones de recuperación' });
    }

    const usuario = usuarios[0];
    const tokenReset = jwt.sign(
      { id: usuario.id_usuario },
      process.env.JWT_SECRET,
      { expiresIn: '15m' }
    );

    const expira = new Date(Date.now() + 15 * 60 * 1000); // 15 minutos

    // Guardar token en la BD
    await sequelize.query(
      `UPDATE Usuarios SET token_reset = :tokenReset, token_expira = :expira
       WHERE id_usuario = :id`,
      {
        replacements: {
          tokenReset,
          expira: expira.toISOString(),
          id: usuario.id_usuario
        },
        type: QueryTypes.UPDATE
      }
    );

    if (process.env.NODE_ENV === 'production') {
      await enviarRecuperacion({ correo, nombre: usuario.nombre, token: tokenReset });
    }
    const respuesta = { mensaje: 'Si el correo existe, recibirá instrucciones de recuperación' };
    if (process.env.NODE_ENV !== 'production') respuesta.tokenReset = tokenReset;
    res.json(respuesta);
  } catch (error) {
    responderErrorInterno(res, 'Error en el servidor', error);
  }
};

/**
 * POST /api/auth/restablecer-contrasena
 * Verifica vigencia y uso del token, valida la nueva contraseña, almacena el
 * hash bcrypt e invalida el token para que no pueda reutilizarse.
 */
const restablecerContrasena = async (req, res) => {
  const { token, nueva_contrasena } = req.body;
  if (nueva_contrasena && !contrasenaSegura(nueva_contrasena)) {
    return res.status(422).json({ mensaje: 'La contraseña debe tener entre 10 y 72 caracteres, mayúscula, minúscula, número y símbolo.' });
  }

  if (!token || !nueva_contrasena) {
    return res.status(400).json({ mensaje: 'Token y nueva contraseña son requeridos' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const usuarios = await sequelize.query(
      `SELECT id_usuario FROM Usuarios
       WHERE id_usuario = :id
         AND token_reset = :token
         AND token_expira > GETDATE()`,
      {
        replacements: { id: decoded.id, token },
        type: QueryTypes.SELECT
      }
    );

    if (usuarios.length === 0) {
      return res.status(400).json({ mensaje: 'Token inválido o expirado' });
    }

    const hash = await bcrypt.hash(nueva_contrasena, 10);

    await sequelize.query(
      `UPDATE Usuarios
       SET contrasena_hash = :hash, token_reset = NULL, token_expira = NULL,
           fecha_actualizacion = GETDATE()
       WHERE id_usuario = :id`,
      {
        replacements: { hash, id: decoded.id },
        type: QueryTypes.UPDATE
      }
    );

    res.json({ mensaje: 'Contraseña restablecida correctamente' });
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(400).json({ mensaje: 'Token inválido o expirado' });
    }
    responderErrorInterno(res, 'Error en el servidor', error);
  }
};

module.exports = { login, recuperarContrasena, restablecerContrasena };
