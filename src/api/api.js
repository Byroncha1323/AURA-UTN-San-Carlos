/**
 * Cliente HTTP único de AURA. Agrega el JWT a cada petición y elimina una
 * sesión vencida antes de avisar a la interfaz que debe volver al acceso.
 */
import axios from 'axios'

// Todas las pantallas reutilizan esta URL y el mismo tiempo máximo de espera.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api',
  timeout: 10000,
})

// Antes de salir del navegador, adjunta el token si existe una sesión iniciada.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Una respuesta 401 significa sesión vencida: limpia datos y vuelve al acceso.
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
