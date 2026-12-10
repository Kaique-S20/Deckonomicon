import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import CartaLinha from '../components/CartaLinha';
import StatusFeedback from '../components/StatusFeedback';
import {
  atualizarDeck,
  buscarCartaScryfallExata,
  buscarDeckPorId,
  buscarSugestoesScryfall,
} from '../services/decksApi';

const STORAGE_RECENTE_KEY = 'deckonomicon_ultimo_deck_visitado';

const TERRENOS_BASICOS = [
  { nome: 'Plains', label: '☀️ Planície', cor: '#e8e4d7' },
  { nome: 'Island', label: '💧 Ilha', cor: '#c1d8e9' },
  { nome: 'Swamp', label: '💀 Pântano', cor: '#cbc2bf' },
  { nome: 'Mountain', label: '🔥 Montanha', cor: '#e49977' },
  { nome: 'Forest', label: '🌳 Floresta', cor: '#a3c095' },
];

const ORDEM_CATEGORIAS = [
  'Comandante',
  'Criaturas',
  'Feitiços',
  'Mágicas Instantâneas',
  'Artefatos',
  'Encantamentos',
  'Terrenos',
  'Planeswalkers',
  'Outros',
];

function obterCategoria(typeLine = '') {
  const tipo = typeLine.toLowerCase();
  if (tipo.includes('land')) return 'Terrenos';
  if (tipo.includes('creature')) return 'Criaturas';
  if (tipo.includes('instant')) return 'Mágicas Instantâneas';
  if (tipo.includes('sorcery')) return 'Feitiços';
  if (tipo.includes('artifact')) return 'Artefatos';
  if (tipo.includes('enchantment')) return 'Encantamentos';
  if (tipo.includes('planeswalker')) return 'Planeswalkers';
  return 'Outros';
}

export default function DeckBuilderPage() {
  const { id } = useParams();
  const [deck, setDeck] = useState(null);
  const [cartas, setCartas] = useState([]);
  const [cartaDestaque, setCartaDestaque] = useState({
    titulo: '',
    nome: '',
    imagem: '',
  });
  const [artCropComandante, setArtCropComandante] = useState('');

  const [termoBusca, setTermoBusca] = useState('');
  const [sugestoes, setSugestoes] = useState([]);
  const [cartaSelecionada, setCartaSelecionada] = useState(null);
  const [quantidadeInput, setQuantidadeInput] = useState(1);

  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [statusSync, setStatusSync] = useState('Sincronizado com o banco ✓');

  async function montarCartaDetalhada(nome, quantidade, comandanteNome) {
    const ehComandante =
      comandanteNome && nome.toLowerCase() === comandanteNome.toLowerCase();
    const api = await buscarCartaScryfallExata(nome);

    if (!api) {
      return {
        nome,
        quantidade: ehComandante ? 1 : quantidade,
        categoria: ehComandante ? 'Comandante' : 'Outros',
        preco: 0,
        imagem: '',
        artCrop: '',
        tipoOriginal: '',
      };
    }

    const precoStr = api.prices?.usd || api.prices?.usd_foil || '0';
    const imagem =
      api.image_uris?.normal || api.card_faces?.[0]?.image_uris?.normal || '';
    const artCrop =
      api.image_uris?.art_crop || api.card_faces?.[0]?.image_uris?.art_crop || imagem;

    return {
      nome: api.name,
      quantidade: ehComandante ? 1 : quantidade,
      categoria: ehComandante ? 'Comandante' : obterCategoria(api.type_line),
      preco: parseFloat(precoStr) || 0,
      imagem,
      artCrop,
      tipoOriginal: api.type_line,
    };
  }

  async function carregarDeck() {
    setCarregando(true);
    setErro('');
    try {
      const dados = await buscarDeckPorId(id);
      setDeck(dados);

      const listaBase = [...(dados.cartas || [])];
      if (
        dados.comandante &&
        !listaBase.some((c) => c.nome.toLowerCase() === dados.comandante.toLowerCase())
      ) {
        listaBase.unshift({ nome: dados.comandante, quantidade: 1 });
      }

      const detalhadas = await Promise.all(
        listaBase.map((c) => montarCartaDetalhada(c.nome, c.quantidade, dados.comandante))
      );

      setCartas(detalhadas);

      const cmd = detalhadas.find((c) => c.categoria === 'Comandante') || detalhadas[0];
      const crop = cmd?.artCrop || '';
      setArtCropComandante(crop);
      setCartaDestaque({
        titulo: `Comandante: ${dados.comandante}`,
        nome: dados.nome,
        imagem: cmd?.imagem || '',
      });

      const total = detalhadas.reduce((acc, c) => acc + c.quantidade, 0);
      localStorage.setItem(
        STORAGE_RECENTE_KEY,
        JSON.stringify({
          id: dados.id,
          nome: dados.nome,
          comandante: dados.comandante,
          imagem: crop,
          totalCartas: total,
        })
      );
    } catch (e) {
      setErro(e.message);
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregarDeck();
  }, [id]);

  useEffect(() => {
    const termo = termoBusca.trim();
    if (termo.length < 3 || cartaSelecionada?.name === termo) {
      setSugestoes([]);
      return;
    }

    const timer = setTimeout(async () => {
      const resultados = await buscarSugestoesScryfall(termo, false);
      setSugestoes(resultados);
    }, 400);

    return () => clearTimeout(timer);
  }, [termoBusca, cartaSelecionada]);

  async function persistirCartas(novaListaCartas) {
    if (!deck) return;
    setStatusSync('Salvando alterações...');
    try {
      const payload = {
        nome: deck.nome,
        comandante: deck.comandante,
        formato: deck.formato,
        cartas: novaListaCartas.map((c) => ({ nome: c.nome, quantidade: c.quantidade })),
      };
      await atualizarDeck(deck.id, payload);
      setStatusSync('Salvo automaticamente ✓');

      const total = novaListaCartas.reduce((acc, c) => acc + c.quantidade, 0);
      localStorage.setItem(
        STORAGE_RECENTE_KEY,
        JSON.stringify({
          id: deck.id,
          nome: deck.nome,
          comandante: deck.comandante,
          imagem: artCropComandante,
          totalCartas: total,
        })
      );
    } catch (e) {
      setStatusSync(`Erro ao salvar: ${e.message}`);
    }
  }

  async function adicionarCartaPorNome(nomeCarta, qtd) {
    const existente = cartas.findIndex(
      (c) => c.nome.toLowerCase() === nomeCarta.toLowerCase()
    );

    let atualizada;
    if (existente >= 0) {
      atualizada = cartas.map((c, idx) => {
        if (idx !== existente || c.categoria === 'Comandante') return c;
        return { ...c, quantidade: c.quantidade + qtd };
      });
    } else {
      const novaCarta = await montarCartaDetalhada(nomeCarta, qtd, deck?.comandante);
      atualizada = [...cartas, novaCarta];
    }

    setCartas(atualizada);
    await persistirCartas(atualizada);
  }

  async function handleAdicionarForm(evento) {
    evento.preventDefault();
    const nomeAlvo = cartaSelecionada?.name || termoBusca.trim();
    if (!nomeAlvo) return;

    await adicionarCartaPorNome(nomeAlvo, Number(quantidadeInput) || 1);
    setTermoBusca('');
    setCartaSelecionada(null);
    setSugestoes([]);
    setQuantidadeInput(1);
  }

  async function handleAlterarQuantidade(nomeCarta, novaQtd) {
    const atualizada =
      novaQtd <= 0
        ? cartas.filter((c) => c.nome !== nomeCarta)
        : cartas.map((c) => (c.nome === nomeCarta ? { ...c, quantidade: novaQtd } : c));

    setCartas(atualizada);
    await persistirCartas(atualizada);
  }

  async function handleRemoverCarta(nomeCarta) {
    const atualizada = cartas.filter((c) => c.nome !== nomeCarta);
    setCartas(atualizada);
    await persistirCartas(atualizada);
  }

  if (carregando || erro) {
    return (
      <main>
        <StatusFeedback
          carregando={carregando}
          erro={erro}
          onTentarNovamente={carregarDeck}
        />
      </main>
    );
  }

  const totalCartas = cartas.reduce((acc, c) => acc + c.quantidade, 0);
  const valorTotal = cartas.reduce((acc, c) => acc + c.quantidade * c.preco, 0);

  const agrupadas = ORDEM_CATEGORIAS.map((categoria) => ({
    categoria,
    itens: cartas.filter((c) => c.categoria === categoria),
  })).filter((grupo) => grupo.itens.length > 0);

  return (
    <main>
      <div style={{ marginBottom: '12px' }}>
        <Link to="/" style={{ color: 'var(--brand-color)', textDecoration: 'none' }}>
          ← Voltar para Meus Decks
        </Link>
      </div>

      <div className="layout-construtor">
        <aside className="comandante-area" id="painel-carta">
          <h2 id="painel-titulo">{cartaDestaque.titulo}</h2>
          <article>
            <figure>
              <img
                id="painel-img"
                src={cartaDestaque.imagem || 'https://placehold.co/250x350/png'}
                alt="Arte da carta"
                style={{ width: '100%', borderRadius: '4.75% / 3.5%' }}
              />
              <figcaption id="painel-nome">{cartaDestaque.nome}</figcaption>
            </figure>
            <div className="estatisticas">
              <p id="painel-total">Total de Cartas: {totalCartas}</p>
              <p id="painel-valor">Valor Estimado: $ {valorTotal.toFixed(2)}</p>
              <p
                style={{
                  fontSize: '0.85em',
                  color: 'var(--brand-color)',
                  marginTop: '12px',
                  textAlign: 'center',
                }}
              >
                {statusSync}
              </p>
            </div>
          </article>
        </aside>

        <div className="conteudo-principal-deck">
          <section className="adicionar-carta">
            <form id="form-adicionar-carta" onSubmit={handleAdicionarForm}>
              <label htmlFor="busca-carta">Adicionar carta ao deck:</label>
              <div style={{ position: 'relative', flexGrow: 1, display: 'flex', gap: '10px' }}>
                <input
                  id="busca-carta"
                  type="text"
                  value={termoBusca}
                  onChange={(e) => {
                    setTermoBusca(e.target.value);
                    setCartaSelecionada(null);
                  }}
                  placeholder="Digite o nome da carta..."
                  autoComplete="off"
                  style={{ flexGrow: 1 }}
                />

                <input
                  id="qtd-carta"
                  type="number"
                  min="1"
                  value={quantidadeInput}
                  onChange={(e) => setQuantidadeInput(e.target.value)}
                  style={{
                    width: '70px',
                    textAlign: 'center',
                    borderRadius: '4px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--surface-color)',
                    color: 'var(--text-primary)',
                  }}
                />

                <button type="submit" id="btn-adicionar">
                  Adicionar
                </button>

                {sugestoes.length > 0 && (
                  <ul
                    style={{
                      position: 'absolute',
                      top: '100%',
                      left: 0,
                      right: '100px',
                      background: 'var(--surface-color)',
                      border: '1px solid var(--brand-color)',
                      borderRadius: '6px',
                      listStyle: 'none',
                      padding: 0,
                      marginTop: '5px',
                      maxHeight: '200px',
                      overflowY: 'auto',
                      zIndex: 1000,
                    }}
                  >
                    {sugestoes.map((carta) => (
                      <li
                        key={carta.id}
                        onClick={() => {
                          setCartaSelecionada(carta);
                          setTermoBusca(carta.name);
                          setSugestoes([]);
                        }}
                        style={{
                          padding: '8px 10px',
                          borderBottom: '1px solid var(--border-color)',
                          cursor: 'pointer',
                        }}
                      >
                        {carta.name}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </form>

            <div
              id="painel-terrenos-basicos"
              style={{
                display: 'flex',
                gap: '8px',
                marginTop: '15px',
                alignItems: 'center',
                flexWrap: 'wrap',
              }}
            >
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.9em', marginRight: '5px' }}>
                Terrenos Básicos:
              </span>
              {TERRENOS_BASICOS.map((terreno) => (
                <button
                  key={terreno.nome}
                  type="button"
                  onClick={() =>
                    adicionarCartaPorNome(terreno.nome, Number(quantidadeInput) || 1)
                  }
                  style={{
                    cursor: 'pointer',
                    padding: '5px 12px',
                    borderRadius: '4px',
                    border: 'none',
                    background: terreno.cor,
                    color: '#111',
                    fontWeight: 'bold',
                  }}
                >
                  {terreno.label}
                </button>
              ))}
            </div>
          </section>

          <section className="lista-cartas" id="container-lista-cartas">
            {agrupadas.map(({ categoria, itens }) => {
              const subtotal = itens.reduce((acc, c) => acc + c.quantidade, 0);
              return (
                <section key={categoria} className="categoria" style={{ marginBottom: '20px' }}>
                  <h3
                    style={{
                      color: 'var(--brand-color)',
                      borderBottom: '1px solid var(--border-color)',
                      paddingBottom: '5px',
                    }}
                  >
                    {categoria} ({subtotal})
                  </h3>
                  <ul style={{ listStyle: 'none', padding: 0, marginTop: '10px' }}>
                    {itens.map((carta) => (
                      <CartaLinha
                        key={carta.nome}
                        carta={carta}
                        ehComandante={carta.categoria === 'Comandante'}
                        onSelecionar={(c) =>
                          setCartaDestaque({
                            titulo: c.tipoOriginal || c.categoria,
                            nome: c.nome,
                            imagem: c.imagem,
                          })
                        }
                        onAlterarQuantidade={handleAlterarQuantidade}
                        onRemover={handleRemoverCarta}
                      />
                    ))}
                  </ul>
                </section>
              );
            })}
          </section>
        </div>
      </div>
    </main>
  );
}