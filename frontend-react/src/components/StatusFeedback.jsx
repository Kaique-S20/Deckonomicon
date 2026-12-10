export default function StatusFeedback({ carregando, erro, onTentarNovamente }) {
  if (carregando) {
    return (
      <div style={{ padding: '24px', textAlign: 'center', color: 'var(--brand-color)' }}>
        Carregando dados do servidor...
      </div>
    );
  }

  if (erro) {
    return (
      <div
        style={{
          padding: '16px',
          margin: '16px 0',
          borderRadius: '6px',
          border: '1px solid #ff6b6b',
          backgroundColor: 'rgba(255, 107, 107, 0.1)',
          color: '#ff6b6b',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
        }}
      >
        <span>{erro}</span>
        {onTentarNovamente && (
          <button
            type="button"
            onClick={onTentarNovamente}
            style={{
              padding: '6px 12px',
              borderRadius: '4px',
              border: '1px solid #ff6b6b',
              background: 'transparent',
              color: '#ff6b6b',
              cursor: 'pointer',
            }}
          >
            Tentar novamente
          </button>
        )}
      </div>
    );
  }

  return null;
}