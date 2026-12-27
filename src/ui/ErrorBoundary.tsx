import { Component, type ReactNode } from 'react';

/** Filet de sécurité : au lieu d'un écran noir, on affiche l'erreur et un bouton pour recharger. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  componentDidCatch(err: Error) { console.error('Erreur d’affichage :', err); }
  render() {
    const { err } = this.state;
    if (!err) return this.props.children;
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: '#0b0b0e', color: '#eee', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, textAlign: 'center', fontFamily: 'system-ui, sans-serif' }}>
        <b style={{ fontSize: 20 }}>Oups, une erreur est survenue</b>
        <code style={{ maxWidth: 900, fontSize: 12, opacity: .8, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{String(err.stack || err.message).slice(0, 900)}</code>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn" onClick={() => this.setState({ err: null })}>Réessayer</button>
          <button className="btn" onClick={() => location.reload()}>Recharger la page</button>
        </div>
      </div>
    );
  }
}
