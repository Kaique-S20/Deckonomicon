const API_URL = 'http://localhost:3000/api/decks';
const SCRYFALL_URL = 'https://api.scryfall.com';

export async function listarDecks() {
  const resposta = await fetch(API_URL);
  if (!resposta.ok) {
    throw new Error('Não foi possível carregar os decks do servidor.');
  }
  return resposta.json();
}

export async function buscarDeckPorId(id) {
  const resposta = await fetch(`${API_URL}/${id}`);
  if (!resposta.ok) {
    throw new Error('Deck não encontrado no banco de dados.');
  }
  return resposta.json();
}

export async function criarDeck(dadosDeck) {
  const resposta = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dadosDeck),
  });
  const dados = await resposta.json();
  if (!resposta.ok) {
    throw new Error(dados.erro || 'Erro ao criar deck.');
  }
  return dados;
}

export async function atualizarDeck(id, dadosDeck) {
  const resposta = await fetch(`${API_URL}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dadosDeck),
  });
  const dados = await resposta.json();
  if (!resposta.ok) {
    throw new Error(dados.erro || 'Erro ao salvar alterações do deck.');
  }
  return dados;
}

export async function excluirDeck(id) {
  const resposta = await fetch(`${API_URL}/${id}`, {
    method: 'DELETE',
  });
  if (!resposta.ok && resposta.status !== 204) {
    const dados = await resposta.json().catch(() => ({}));
    throw new Error(dados.erro || 'Erro ao excluir deck.');
  }
}

export async function buscarCartaScryfallExata(nome) {
  const resposta = await fetch(
    `${SCRYFALL_URL}/cards/named?exact=${encodeURIComponent(nome)}`
  );
  if (!resposta.ok) return null;
  return resposta.json();
}

export async function buscarSugestoesScryfall(termo, apenasComandantes = false) {
  const filtro = apenasComandantes ? ' is:commander' : '';
  const resposta = await fetch(
    `${SCRYFALL_URL}/cards/search?q=${encodeURIComponent(termo)}${filtro}`
  );
  if (!resposta.ok) return [];
  const dados = await resposta.json();
  return (dados.data || []).slice(0, 6);
}