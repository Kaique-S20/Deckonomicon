import { Link } from 'react-router-dom';

export default function DeckRow({ deck, cores, onExcluir }) {
  const simbolos = !cores || cores.length === 0 ? ['C'] : cores;

  return (
    <tr>
      <td style={{ maxWidth: '220px' }}>
        <Link
          to={`/deck/${deck.id}`}
          title={deck.nome}
          style={{
            display: 'block',
            maxWidth: '100%',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            color: 'var(--text-primary)',
            textDecoration: 'none',
            fontWeight: 'bold',
          }}
        >
          🃏 {deck.nome}
        </Link>
      </td>
      <td style={{ whiteSpace: 'nowrap' }}>{deck.formato}</td>
      <td>
        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
          {simbolos.map((cor) => (
            <img
              key={cor}
              src={`https://svgs.scryfall.io/card-symbols/${cor}.svg`}
              alt={cor}
              title={cor}
              style={{
                width: '18px',
                height: '18px',
                borderRadius: '50%',
                boxShadow: '0 0 2px rgba(0,0,0,0.8)',
              }}
            />
          ))}
        </div>
      </td>
      <td style={{ whiteSpace: 'nowrap' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <span>{deck.comandante}</span>
          <button
            type="button"
            onClick={() => onExcluir(deck)}
            title="Excluir deck"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#ff6b6b',
              cursor: 'pointer',
              fontSize: '1.05em',
              padding: '2px 4px',
            }}
          >
            🗑️
          </button>
        </div>
      </td>
    </tr>
  );
}