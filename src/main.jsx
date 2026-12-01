import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';

class ErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <main style={{ minHeight: '100vh', boxSizing: 'border-box', padding: '2rem', display: 'grid', placeContent: 'center', background: '#10131a', color: '#f4f6fb', fontFamily: 'system-ui, sans-serif' }}>
          <section style={{ maxWidth: '38rem', padding: '2rem', border: '1px solid #343b49', borderRadius: '12px', background: '#191e28' }}>
            <h1 style={{ marginTop: 0 }}>Etwas ist schiefgelaufen. Bitte App neu starten.</h1>
            <pre style={{ color: '#c7ceda', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{this.state.error?.message || String(this.state.error)}</pre>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(<ErrorBoundary><App /></ErrorBoundary>);
