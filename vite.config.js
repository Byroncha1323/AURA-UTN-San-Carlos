// Configuración del empaquetador del frontend.
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // React transforma el JSX; AURA usa un único sistema CSS propio y explícito.
  plugins: [react()],
})
