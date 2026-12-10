export default function CartaLinha({
  carta,
  ehComandante,
  onSelecionar,
  onAlterarQuantidade,
  onRemover,
}) {
  return (
    <li
      onClick={() => onSelecionar(carta)}
      style={{
        cursor: 'pointer',
        padding: '8px 5px',
        borderBottom: '1px solid rgba(255,255,255,0.05)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', flexGrow: 1, gap: '10px' }}>
        <input
          type="number"
          min="0"
          value={carta.quantidade}
          disabled={ehComandante}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => onAlterarQuantidade(carta.nome, parseInt(e.target.value, 10) || 0)}
          style={{
            width: '50px',
            textAlign: 'center',
            borderRadius: '4px',
            border: '1px solid var(--border-color)',
            background: 'var(--surface-color)',
            color: 'var(--brand-color)',
            fontWeight: 'bold',
            padding: '2px',
          }}
        />
        <span>{carta.nome}</span>
      </div>

      <span style={{ color: 'var(--text-secondary)', marginRight: '15px' }}>
        $ {(carta.preco * carta.quantidade).toFixed(2)}
      </span>

      {!ehComandante && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemover(carta.nome);
          }}
          title="Remover carta do deck"
          style={{
            background: 'transparent',
            border: 'none',
            color: '#ff6b6b',
            cursor: 'pointer',
            fontWeight: 'bold',
            fontSize: '1.2em',
            padding: '0 5px',
          }}
        >
          &times;
        </button>
      )}
    </li>
  );
}