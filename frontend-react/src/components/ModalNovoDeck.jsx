import { useEffect, useRef, useState } from 'react';
import { buscarSugestoesScryfall } from '../services/decksApi';

export default function ModalNovoDeck({
  aberto,
  onFechar,
  onCriar,
  pastas = [],
  pastaInicial = 'none',
}) {
  const dialogRef = useRef(null);
  const [nome, setNome] = useState('');
  const [formato, setFormato] = useState('Commander / EDH');
  const [comandante, setComandante] = useState('');
  const [pastaId, setPastaId] = useState(pastaInicial);
  const [apenasValidos, setApenasValidos] = useState(true);
  const [sugestoes, setSugestoes] = useState([]);
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (aberto && !dialog.open) {
      setPastaId(pastaInicial);
      dialog.showModal();
    } else if (!aberto && dialog.open) {
      dialog.close();
    }
  }, [aberto, pastaInicial]);

  useEffect(() => {
    const termo = comandante.trim();
    if (termo.length < 3) {
      setSugestoes([]);
      return;
    }

    const timer = setTimeout(async () => {
      const resultados = await buscarSugestoesScryfall(termo, apenasValidos);
      setSugestoes(resultados);
    }, 400);

    return () => clearTimeout(timer);
  }, [comandante, apenasValidos]);

  async function handleSubmit(evento) {
    evento.preventDefault();
    setErroForm('');

    if (!nome.trim() || !comandante.trim()) {
      setErroForm('Preencha o nome do deck e o comandante.');
      return;
    }

    setSalvando(true);
    try {
      await onCriar(
        {
          nome: nome.trim(),
          formato,
          comandante: comandante.trim(),
          cartas: [{ nome: comandante.trim(), quantidade: 1 }],
        },
        pastaId
      );
      setNome('');
      setComandante('');
      setSugestoes([]);
      onFechar();
    } catch (erro) {
      setErroForm(erro.message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <dialog ref={dialogRef} className="modal-criacao" onClose={onFechar}>
      <div className="modal-header">
        <h2>Criar Novo Deck</h2>
        <button type="button" className="btn-fechar" onClick={onFechar}>
          &times;
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="input-group">
          <label htmlFor="deck-nome">Nome</label>
          <input
            id="deck-nome"
            type="text"
            maxLength={30}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex: Fome Insaciável"
            required
          />
        </div>

        <p className="aviso-modal">⚠️ O Deckonomicon é um ambiente amigável.</p>

        <div className="linha-dupla">
          <div className="input-group">
            <label htmlFor="deck-formato">Formato</label>
            <select
              id="deck-formato"
              value={formato}
              onChange={(e) => setFormato(e.target.value)}
            >
              <option value="Commander / EDH">Commander / EDH</option>
              <option value="Standard">Standard</option>
              <option value="Modern">Modern</option>
            </select>
          </div>

          <div className="input-group" style={{ position: 'relative' }}>
            <label htmlFor="deck-comandante">Comandante</label>
            <input
              id="deck-comandante"
              type="text"
              value={comandante}
              onChange={(e) => setComandante(e.target.value)}
              placeholder="🔍 Ex: Ygra, Eater of All"
              autoComplete="off"
              required
            />

            {sugestoes.length > 0 && (
              <ul
                style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  width: '100%',
                  background: 'var(--surface-color)',
                  border: '1px solid var(--brand-color)',
                  borderRadius: '6px',
                  listStyle: 'none',
                  padding: 0,
                  marginTop: '5px',
                  maxHeight: '180px',
                  overflowY: 'auto',
                  zIndex: 1000,
                }}
              >
                {sugestoes.map((carta) => (
                  <li
                    key={carta.id}
                    onClick={() => {
                      setComandante(carta.name);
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

            <label className="checkbox-legal">
              <input
                type="checkbox"
                checked={apenasValidos}
                onChange={(e) => setApenasValidos(e.target.checked)}
              />{' '}
              Buscar apenas cartas válidas
            </label>
          </div>
        </div>

        <div className="separador-modal">
          <span>Opções Avançadas</span>
        </div>

        <div className="input-group">
          <label htmlFor="deck-pasta">Pasta</label>
          <select
            id="deck-pasta"
            value={pastaId}
            onChange={(e) => setPastaId(e.target.value)}
          >
            <option value="none">Sem Pasta</option>
            {pastas.map((pasta) => (
              <option key={pasta.id} value={String(pasta.id)}>
                {pasta.nome}
              </option>
            ))}
          </select>
        </div>

        {erroForm && (
          <p style={{ color: '#ff6b6b', marginTop: '10px', fontSize: '0.9em' }}>{erroForm}</p>
        )}

        <div className="modal-footer">
          <button type="submit" className="btn-criar-deck" disabled={salvando}>
            {salvando ? 'Criando...' : 'Criar'}
          </button>
        </div>
      </form>
    </dialog>
  );
}