import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DeckRow from '../components/DeckRow';
import ModalNovaPasta from '../components/ModalNovaPasta';
import ModalNovoDeck from '../components/ModalNovoDeck';
import StatusFeedback from '../components/StatusFeedback';
import {
  buscarCartaScryfallExata,
  criarDeck,
  excluirDeck,
  listarDecks,
} from '../services/decksApi';

const STORAGE_RECENTE_KEY = 'deckonomicon_ultimo_deck_visitado';
const STORAGE_PASTAS_KEY = 'deckonomicon_pastas';
const STORAGE_DECK_PASTAS_KEY = 'deckonomicon_deck_pastas';

export default function MeusDecksPage() {
  const navigate = useNavigate();
  const [decks, setDecks] = useState([]);
  const [coresMap, setCoresMap] = useState({});
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const [pastas, setPastas] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_PASTAS_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [deckPastasMap, setDeckPastasMap] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_DECK_PASTAS_KEY) || '{}');
    } catch {
      return {};
    }
  });
  const [pastaAtualId, setPastaAtualId] = useState(null);

  const [modalAberto, setModalAberto] = useState(false);
  const [modalPastaAberto, setModalPastaAberto] = useState(false);
  const [deckRecente, setDeckRecente] = useState(null);

  async function carregarDados() {
    setCarregando(true);
    setErro('');
    try {
      const lista = await listarDecks();
      setDecks(lista);

      const mapaCores = {};
      await Promise.all(
        lista.map(async (deck) => {
          const cartaApi = await buscarCartaScryfallExata(deck.comandante);
          mapaCores[deck.id] = cartaApi?.color_identity || [];
        })
      );
      setCoresMap(mapaCores);

      const salvo = JSON.parse(localStorage.getItem(STORAGE_RECENTE_KEY) || 'null');
      const encontrado = salvo ? lista.find((d) => d.id === salvo.id) : null;
      if (encontrado) {
        setDeckRecente({ ...encontrado, imagem: salvo.imagem, totalCartas: salvo.totalCartas });
      } else if (lista.length > 0) {
        const ultimo = lista[lista.length - 1];
        const cartaApi = await buscarCartaScryfallExata(ultimo.comandante);
        const img =
          cartaApi?.image_uris?.art_crop ||
          cartaApi?.card_faces?.[0]?.image_uris?.art_crop ||
          '';
        setDeckRecente({ ...ultimo, imagem: img, totalCartas: 1 });
      } else {
        setDeckRecente(null);
      }
    } catch (e) {
      setErro(e.message);
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregarDados();
  }, []);

  function handleCriarPasta(nomePasta) {
    const atualizadas = [...pastas, { id: Date.now(), nome: nomePasta }];
    setPastas(atualizadas);
    localStorage.setItem(STORAGE_PASTAS_KEY, JSON.stringify(atualizadas));
  }

  function handleExcluirPasta(pasta) {
    const confirmou = window.confirm(
      `Deseja excluir a pasta "${pasta.nome}"? Os decks dentro dela voltarão para a tela principal.`
    );
    if (!confirmou) return;

    const atualizadas = pastas.filter((p) => p.id !== pasta.id);
    const novoMapa = { ...deckPastasMap };
    Object.keys(novoMapa).forEach((deckId) => {
      if (String(novoMapa[deckId]) === String(pasta.id)) {
        delete novoMapa[deckId];
      }
    });

    setPastas(atualizadas);
    setDeckPastasMap(novoMapa);
    localStorage.setItem(STORAGE_PASTAS_KEY, JSON.stringify(atualizadas));
    localStorage.setItem(STORAGE_DECK_PASTAS_KEY, JSON.stringify(novoMapa));
  }

  async function handleCriarDeck(novoDeck, pastaEscolhida) {
    const criado = await criarDeck(novoDeck);
    const cartaApi = await buscarCartaScryfallExata(criado.comandante);
    const img =
      cartaApi?.image_uris?.art_crop ||
      cartaApi?.card_faces?.[0]?.image_uris?.art_crop ||
      '';

    if (pastaEscolhida && pastaEscolhida !== 'none') {
      const novoMapa = { ...deckPastasMap, [criado.id]: pastaEscolhida };
      setDeckPastasMap(novoMapa);
      localStorage.setItem(STORAGE_DECK_PASTAS_KEY, JSON.stringify(novoMapa));
    }

    setDecks((prev) => [...prev, criado]);
    setCoresMap((prev) => ({ ...prev, [criado.id]: cartaApi?.color_identity || [] }));

    const infoRecente = {
      id: criado.id,
      nome: criado.nome,
      comandante: criado.comandante,
      imagem: img,
      totalCartas: 1,
    };
    localStorage.setItem(STORAGE_RECENTE_KEY, JSON.stringify(infoRecente));
    setDeckRecente(infoRecente);
  }

  async function handleExcluirDeck(deck) {
    if (!window.confirm(`Deseja realmente excluir o deck "${deck.nome}"?`)) return;
    try {
      await excluirDeck(deck.id);
      const restantes = decks.filter((d) => d.id !== deck.id);
      setDecks(restantes);

      const novoMapa = { ...deckPastasMap };
      delete novoMapa[deck.id];
      setDeckPastasMap(novoMapa);
      localStorage.setItem(STORAGE_DECK_PASTAS_KEY, JSON.stringify(novoMapa));

      if (deckRecente?.id === deck.id) {
        localStorage.removeItem(STORAGE_RECENTE_KEY);
        setDeckRecente(restantes[restantes.length - 1] || null);
      }
    } catch (e) {
      setErro(e.message);
    }
  }

  const decksVisiveis = decks.filter((deck) => {
    const pastaDoDeck = deckPastasMap[deck.id];
    const pastaExiste = pastas.some((p) => String(p.id) === String(pastaDoDeck));

    if (pastaAtualId === null) {
      return !pastaDoDeck || pastaDoDeck === 'none' || !pastaExiste;
    }
    return String(pastaDoDeck) === String(pastaAtualId);
  });

  return (
    <main>
      <section className="acoes-deck">
        <h1>Seus Decks de Commander</h1>
        <button
          type="button"
          className="btn-novo-deck"
          onClick={() => setModalAberto(true)}
        >
          + Novo Deck
        </button>
        <button
          type="button"
          className="btn-novo-deck"
          onClick={() => setModalPastaAberto(true)}
        >
          + Nova Pasta
        </button>
      </section>

      <StatusFeedback
        carregando={carregando}
        erro={erro}
        onTentarNovamente={carregarDados}
      />

      {!carregando && (
        <div className="layout-dashboard">
          <section className="lista-decks">
            <table>
              <thead>
                <tr>
                  <th>Nome do Deck</th>
                  <th>Formato</th>
                  <th>Cores</th>
                  <th>Comandante</th>
                </tr>
              </thead>
              <tbody>
                {pastaAtualId !== null && (
                  <tr
                    onClick={() => setPastaAtualId(null)}
                    style={{
                      cursor: 'pointer',
                      backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    }}
                  >
                    <td colSpan="4" style={{ color: '#bfa6ff', fontWeight: 'bold' }}>
                      ⬆️ Subir um nível (Voltar)
                    </td>
                  </tr>
                )}

                {pastaAtualId === null &&
                  pastas.map((pasta) => {
                    const qtdDecks = decks.filter(
                      (d) => String(deckPastasMap[d.id]) === String(pasta.id)
                    ).length;

                    return (
                      <tr
                        key={pasta.id}
                        onClick={() => setPastaAtualId(pasta.id)}
                        style={{ cursor: 'pointer' }}
                      >
                        <td
                          title={pasta.nome}
                          style={{
                            color: 'var(--brand-color)',
                            fontWeight: 'bold',
                            maxWidth: '220px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          📁 {pasta.nome}{' '}
                          <span style={{ color: 'var(--text-secondary)', fontWeight: 'normal' }}>
                            ({qtdDecks})
                          </span>
                        </td>
                        <td style={{ color: 'var(--text-secondary)' }}>-</td>
                        <td style={{ color: 'var(--text-secondary)' }}>-</td>
                        <td style={{ color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: '8px',
                            }}
                          >
                            <span>Pasta</span>
                            <button
                              type="button"
                              title="Excluir pasta"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleExcluirPasta(pasta);
                              }}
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
                  })}

                {decksVisiveis.length === 0 &&
                (pastaAtualId !== null || pastas.length === 0) ? (
                  <tr>
                    <td colSpan="4" style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
                      Nenhum deck nesta visualização. Clique em &quot;+ Novo Deck&quot; para adicionar.
                    </td>
                  </tr>
                ) : (
                  decksVisiveis.map((deck) => (
                    <DeckRow
                      key={deck.id}
                      deck={deck}
                      cores={coresMap[deck.id]}
                      onExcluir={handleExcluirDeck}
                    />
                  ))
                )}
              </tbody>
            </table>
          </section>

          <aside className="decks-recentes">
            <h2>Deck Mais Recente</h2>
            <article
              onClick={() => deckRecente && navigate(`/deck/${deckRecente.id}`)}
              style={{ cursor: deckRecente ? 'pointer' : 'default' }}
            >
              <figure>
                <img
                  id="painel-img"
                  src={
                    deckRecente?.imagem ||
                    `https://placehold.co/100x100/2ecc71/111?text=${
                      deckRecente ? deckRecente.nome.charAt(0).toUpperCase() : 'D'
                    }`
                  }
                  alt="Arte do Deck"
                  style={{ objectFit: 'cover' }}
                />
                <figcaption id="painel-nome">
                  {deckRecente ? deckRecente.nome : 'Nenhum deck selecionado'}
                </figcaption>
              </figure>
              <p id="painel-status">
                {deckRecente
                  ? `${deckRecente.comandante} • ${deckRecente.totalCartas || 1}/100 cartas`
                  : 'Status: -'}
              </p>
            </article>
          </aside>
        </div>
      )}

      <ModalNovoDeck
        aberto={modalAberto}
        onFechar={() => setModalAberto(false)}
        onCriar={handleCriarDeck}
        pastas={pastas}
        pastaInicial={pastaAtualId !== null ? String(pastaAtualId) : 'none'}
      />

      <ModalNovaPasta
        aberto={modalPastaAberto}
        onFechar={() => setModalPastaAberto(false)}
        onCriarPasta={handleCriarPasta}
      />
    </main>
  );
}