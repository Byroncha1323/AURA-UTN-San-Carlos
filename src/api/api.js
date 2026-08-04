/**
 * @file api.js
 * @description Cliente HTTP unificado de AURA basado en Axios.
 * Configura la URL base y los tiempos de espera del servidor, adjunta automáticamente
 * el token de autenticación JWT almacenado en `localStorage` a cada solicitud saliente,
 * y maneja de forma centralizada los errores de expiración de sesión (401 HTTP).
 */
import axios from 'axios'

/**
 * Instancia global de Axios configurada para la API REST de AURA.
 */
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api',
  timeout: 10000,
})

/**
 * Interceptor de Solicitud (Request Interceptor).
 * Adjunta el token JWT de la cabecera Authorization ('Bearer <token>') si existe sesión activa.
 */
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

/**
 * Interceptor de Respuesta (Response Interceptor).
 * Detecta respuestas con estado HTTP 401 (No autorizado / Token vencido), limpia las credenciales
 * locales y dispara el evento personalizado 'sesion-expirada' para notificar a la interfaz.
 */
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem('token')) {
      localStorage.removeItem('token')
      localStorage.removeItem('usuario')
      window.dispatchEvent(new Event('sesion-expirada'))
    }
    return Promise.reject(error)
  },
)

export default api

