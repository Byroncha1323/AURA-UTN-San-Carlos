/**
 * Punto de entrada del frontend.
 *
 * React busca el elemento `root` definido en `index.html` y coloca all toda la
 * aplicacin. `StrictMode` ayuda a detectar efectos secundarios durante el
 * desarrollo; no cambia el comportamiento de la versin compilada.
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import AppErrorBoundary from './components/AppErrorBoundary.jsx'

// StrictMode ayuda a descubrir efectos secundarios durante el desarrollo.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
)
