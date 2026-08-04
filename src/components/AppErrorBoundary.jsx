/**
 * @file AppErrorBoundary.jsx
 * @description Componente límite de error (Error Boundary) para React.
 * Captura excepciones no controladas en el árbol de componentes descendiente,
 * registrándolas defensivamente y mostrando una pantalla de recuperación amistosa
 * en lugar de permitir que la interfaz colapse por completo.
 */
import { Component } from "react";

/**
 * Componente de clase que actúa como última barrera defensiva de la interfaz AURA.
 * Si un subcomponente falla, mantiene la aplicación viva y permite recargar.
 */
export default class AppErrorBoundary extends Component {
  state = { error: null };

  /**
   * Actualiza el estado cuando ocurre un error en un componente hijo.
   * @param {Error} error - El objeto de error capturado.
   * @returns {Object} Nuevo estado con la referencia al error.
   */
  static getDerivedStateFromError(error) {
    return { error };
  }

  /**
   * Registra los detalles del error capturado para diagnóstico.
   * @param {Error} error - El error lanzado.
   * @param {React.ErrorInfo} info - Información de la pila de componentes.
   */
  componentDidCatch(error, info) {
    console.error("AURA recuperó un error de interfaz", error, info);
  }

  /**
   * Renderiza los componentes hijos o la interfaz de recuperación ante fallos.
   * @returns {JSX.Element} Elementos hijos o la pantalla de error fatal.
   */
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="fatal-error" role="alert">
        <div>
          <span>AU</span>
          <h1>No fue posible mostrar este módulo</h1>
          <p>La sesión sigue protegida. Recargue la pantalla para continuar.</p>
          <button onClick={() => window.location.reload()}>Recargar AURA</button>
        </div>
      </main>
    );
  }
}

