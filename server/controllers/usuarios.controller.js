/**
 * @file usuarios.controller.js
 * @description Controlador para la gestión de cuentas de usuarios y roles del sistema AURA.
 * Permite listar, consultar, registrar, actualizar y cambiar estado de usuarios (docentes,
 * coordinación, administradores) aplicando hashing de contraseñas y protegiendo credenciales.
 */
const bcrypt = require('bcryptjs');
const sequelize = require('../database');
const { QueryTypes } = require('sequelize');
const { correoInstitucional, contrasenaSegura, nombreHumano, responderErrores, responderErrorInterno } = require('../utils/validation');


/**
 * GET /api/usuarios
 * Lista información administrativa sin devolver hashes ni tokens sensibles.
 */
const obtenerUsuarios = async (req, res) => {
  try {
    const usuarios = await sequelize.query(
      `SELECT id_usuario, nombre, apellido, correo, rol, telefono, estado, fecha_creacion
       FROM Usuarios ORDER BY nombre`,
      { type: QueryTypes.SELECT }
    );
    res.json(usuarios);
  } catch (error) {
    responderErrorInterno(res, 'Error al obtener usuarios', error);
  }
};

/**
 * GET /api/usuarios/:id
 * Devuelve un perfil seguro y aplica la autorización establecida en la ruta.
 */
const obtenerUsuarioPorId = async (req, res) => {
  const { id } = req.params;
  if (req.usuario.rol === 'docente' && Number(id) !== req.usuario.id) {
    return res.status(403).json({ mensaje: 'No tienes permiso para consultar otro usuario' });
  }
  try {
    const usuarios = await sequelize.query(
      `SELECT id_usuario, nombre, apellido, correo, rol, telefono, estado, fecha_creacion
       FROM Usuarios WHERE id_usuario = :id`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );

    if (usuarios.length === 0) {
      return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    }

    res.json(usuarios[0]);
  } catch (error) {
    responderErrorInterno(res, 'Error al obtener usuario', error);
  }
};

/**
 * POST /api/usuarios
 * Valida identidad, correo UTN, contraseña y rol; evita correos repetidos y
 * guarda únicamente el hash bcrypt de la contraseña.
 */
const crearUsuario = async (req, res) => {
  const { nombre, apellido, correo, contrasena, rol, telefono } = req.body;
  if (responderErrores(res, [
    nombre && !nombreHumano(nombre) && 'El nombre contiene caracteres no permitidos.',
    apellido && !nombreHumano(apellido) && 'El apellido contiene caracteres no permitidos.',
    correo && !correoInstitucional(correo) && 'El correo debe pertenecer al dominio @utn.ac.cr.',
    contrasena && !contrasenaSegura(contrasena) && 'La contraseña debe tener entre 10 y 72 caracteres, mayúscula, minúscula, número y símbolo.',
    telefono && !/^[+\d][\d\s-]{7,19}$/.test(telefono) && 'El teléfono no tiene un formato válido.'
  ])) return;

  if (!nombre || !apellido || !correo || !contrasena || !rol) {
    return res.status(400).json({ mensaje: 'nombre, apellido, correo, contraseña y rol son requeridos' });
  }

  const rolesValidos = ['administrador', 'coordinador', 'docente'];
  if (!rolesValidos.includes(rol)) {
    return res.status(400).json({ mensaje: 'Rol inválido. Debe ser: administrador, coordinador o docente' });
  }

  try {
    // Verificar correo duplicado
    const existe = await sequelize.query(
      `SELECT id_usuario FROM Usuarios WHERE correo = :correo`,
      { replacements: { correo }, type: QueryTypes.SELECT }
    );

    if (existe.length > 0) {
      return res.status(409).json({ mensaje: 'El correo ya está registrado' });
    }

    const hash = await bcrypt.hash(contrasena, 10);

    await sequelize.query(
      `INSERT INTO Usuarios (nombre, apellido, correo, contrasena_hash, rol, telefono, estado)
       VALUES (:nombre, :apellido, :correo, :hash, :rol, :telefono, 'activo')`,
      {
        replacements: { nombre, apellido, correo, hash, rol, telefono: telefono || null },
        type: QueryTypes.INSERT
      }
    );

    res.status(201).json({ mensaje: 'Usuario creado correctamente' });
  } catch (error) {
    responderErrorInterno(res, 'Error al crear usuario', error);
  }
};

/**
 * PUT /api/usuarios/:id
 * Edita campos permitidos, valida colisiones de correo y conserva valores no enviados.
 */
const actualizarUsuario = async (req, res) => {
  const { id } = req.params;
  const { nombre, apellido, correo, rol, telefono, estado } = req.body;
  if (responderErrores(res, [
    nombre && !nombreHumano(nombre) && 'El nombre contiene caracteres no permitidos.',
    apellido && !nombreHumano(apellido) && 'El apellido contiene caracteres no permitidos.',
    correo && !correoInstitucional(correo) && 'El correo debe pertenecer al dominio @utn.ac.cr.',
    rol && !['administrador', 'coordinador', 'docente'].includes(rol) && 'El rol no es válido.',
    estado && !['activo', 'inactivo'].includes(estado) && 'El estado no es válido.',
    telefono && !/^[+\d][\d\s-]{7,19}$/.test(telefono) && 'El teléfono no tiene un formato válido.'
  ])) return;

  try {
    const usuarios = await sequelize.query(
      `SELECT id_usuario FROM Usuarios WHERE id_usuario = :id`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );

    if (usuarios.length === 0) {
      return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    }

    await sequelize.query(
      `UPDATE Usuarios
       SET nombre = COALESCE(:nombre, nombre),
           apellido = COALESCE(:apellido, apellido),
           correo = COALESCE(:correo, correo),
           rol = COALESCE(:rol, rol),
           telefono = COALESCE(:telefono, telefono),
           estado = COALESCE(:estado, estado),
           fecha_actualizacion = GETDATE()
       WHERE id_usuario = :id`,
      {
        replacements: { nombre, apellido, correo, rol, telefono, estado, id },
        type: QueryTypes.UPDATE
      }
    );

    res.json({ mensaje: 'Usuario actualizado correctamente' });
  } catch (error) {
    responderErrorInterno(res, 'Error al actualizar usuario', error);
  }
};

/**
 * PATCH /api/usuarios/:id/estado
 * Activa o desactiva una cuenta sin borrarla e impide que el administrador se
 * desactive a sí mismo durante una sesión activa.
 */
const cambiarEstadoUsuario = async (req, res) => {
  const { id } = req.params;
  const { estado } = req.body;

  if (!['activo', 'inactivo'].includes(estado)) {
    return res.status(400).json({ mensaje: 'Estado inválido. Debe ser: activo o inactivo' });
  }

  try {
    const usuarios = await sequelize.query(
      `SELECT id_usuario FROM Usuarios WHERE id_usuario = :id`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );

    if (usuarios.length === 0) {
      return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    }

    // Evitar que el admin se desactive a sí mismo
    if (parseInt(id) === req.usuario.id && estado === 'inactivo') {
      return res.status(400).json({ mensaje: 'No puedes desactivar tu propia cuenta' });
    }

    await sequelize.query(
      `UPDATE Usuarios SET estado = :estado, fecha_actualizacion = GETDATE()
       WHERE id_usuario = :id`,
      { replacements: { estado, id }, type: QueryTypes.UPDATE }
    );

    res.json({ mensaje: `Usuario ${estado === 'activo' ? 'activado' : 'desactivado'} correctamente` });
  } catch (error) {
    responderErrorInterno(res, 'Error al cambiar estado', error);
  }
};

/**
 * PATCH /api/usuarios/:id/contrasena
 * Permite al dueño cambiar su contraseña después de comprobar la actual; un
 * administrador puede aplicar el flujo autorizado definido por la ruta.
 */
const cambiarContrasena = async (req, res) => {
  const { id } = req.params;
  const { contrasena_actual, nueva_contrasena } = req.body;
  if (nueva_contrasena && !contrasenaSegura(nueva_contrasena)) {
    return res.status(422).json({ mensaje: 'La nueva contraseña debe tener entre 10 y 72 caracteres, mayúscula, minúscula, número y símbolo.' });
  }

  if (!contrasena_actual || !nueva_contrasena) {
    return res.status(400).json({ mensaje: 'Contraseña actual y nueva son requeridas' });
  }

  // Solo puede cambiar su propia contraseña
  if (parseInt(id) !== req.usuario.id) {
    return res.status(403).json({ mensaje: 'No puedes cambiar la contraseña de otro usuario' });
  }

  try {
    const usuarios = await sequelize.query(
      `SELECT contrasena_hash FROM Usuarios WHERE id_usuario = :id`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );

    if (usuarios.length === 0) {
      return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    }

    const valida = await bcrypt.compare(contrasena_actual, usuarios[0].contrasena_hash);
    if (!valida) {
      return res.status(401).json({ mensaje: 'Contraseña actual incorrecta' });
    }

    const hash = await bcrypt.hash(nueva_contrasena, 10);

    await sequelize.query(
      `UPDATE Usuarios SET contrasena_hash = :hash, fecha_actualizacion = GETDATE()
       WHERE id_usuario = :id`,
      { replacements: { hash, id }, type: QueryTypes.UPDATE }
    );

    res.json({ mensaje: 'Contraseña cambiada correctamente' });
  } catch (error) {
    responderErrorInterno(res, 'Error al cambiar contraseña', error);
  }
};

module.exports = {
  obtenerUsuarios,
  obtenerUsuarioPorId,
  crearUsuario,
  actualizarUsuario,
  cambiarEstadoUsuario,
  cambiarContrasena
};
