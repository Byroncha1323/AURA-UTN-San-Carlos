/**
 * @file main.jsx
 * @description Punto de entrada principal de la aplicación React de AURA.
 * Inicializa el árbol de componentes dentro del elemento DOM `#root`, envolviendo
 * la aplicación en StrictMode para detectar efectos secundarios en desarrollo y
 * AppErrorBoundary para prevenir caídas catastróficas del sistema.
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import AppErrorBoundary from './components/AppErrorBoundary.jsx'

/**
 * Renderiza la jerarquía principal de componentes en el DOM.
 * StrictMode ayuda a descubrir efectos secundarios durante el desarrollo.
 */
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
)

