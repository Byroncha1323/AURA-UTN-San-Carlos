import { Component } from "react";

/**
 * Última barrera visual. Si un componente falla, mantiene la aplicación viva y
 * ofrece recargar en lugar de dejar una pantalla blanca sin explicación.
 */
export default class AppErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("AURA recuperó un error de interfaz", error, info);
  }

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
