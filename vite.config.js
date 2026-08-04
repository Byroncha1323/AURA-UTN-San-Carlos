// Configuración del empaquetador del frontend.
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  // React transforma JSX; Tailwind procesa las utilidades de estilo.
  plugins: [
    react(),
    tailwindcss(),
  ],
})
