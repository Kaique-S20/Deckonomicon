/* ==========================================
0. BANCO DE DADOS E ESTADO
   ========================================== */
let minhasPastas = [];
let meusDecks = [];
let comandanteSelecionado = null;
let pastaAtualId = null;

const tabelaBody = document.getElementById('tabela-decks-body');

// Traduz a identidade de cor (ex: ["R", "G"]) para os símbolos oficiais SVG do Scryfall
function traduzirCores(identidade) {
    if (!identidade || identidade.length === 0) {
        return `<img src="https://svgs.scryfall.io/card-symbols/C.svg" title="Incolor" style="width: 18px; height: 18px; border-radius: 50%; box-shadow: 0 0 2px rgba(0,0,0,0.8);">`;
    }

    const HTMLSimbolos = identidade.map(cor => {
        return `<img src="https://svgs.scryfall.io/card-symbols/${cor}.svg" title="${cor}" style="width: 18px; height: 18px; border-radius: 50%; box-shadow: 0 0 2px rgba(0,0,0,0.8);">`;
    }).join('');

    return `<div style="display: flex; gap: 4px; align-items: center;">${HTMLSimbolos}</div>`;
}

const STORAGE_PASTAS_KEY = 'deckonomicon_pastas';
const STORAGE_DECK_PASTAS_KEY = 'deckonomicon_deck_pastas';
const STORAGE_CORES_KEY = 'deckonomicon_cores_comandantes';
const STORAGE_ULTIMO_VISITADO_KEY = 'deckonomicon_ultimo_deck_visitado';

let deckPastasMap = JSON.parse(localStorage.getItem(STORAGE_DECK_PASTAS_KEY) || '{}');
let cacheCoresComandantes = JSON.parse(localStorage.getItem(STORAGE_CORES_KEY) || '{}');

function carregarPastasSalvas() {
    try {
        minhasPastas = JSON.parse(localStorage.getItem(STORAGE_PASTAS_KEY) || '[]');
    } catch (_) {
        minhasPastas = [];
    }
}

function salvarPastasNoStorage() {
    localStorage.setItem(STORAGE_PASTAS_KEY, JSON.stringify(minhasPastas));
    localStorage.setItem(STORAGE_DECK_PASTAS_KEY, JSON.stringify(deckPastasMap));
}

function salvarCacheCores(nomeComandante, colorIdentity) {
    if (!nomeComandante || !Array.isArray(colorIdentity)) return;
    cacheCoresComandantes[nomeComandante.toLowerCase()] = colorIdentity;
    localStorage.setItem(STORAGE_CORES_KEY, JSON.stringify(cacheCoresComandantes));
}

async function obterHtmlCoresComandante(nomeComandante) {
    if (!nomeComandante) return 'A definir';
    const chave = nomeComandante.toLowerCase();

    if (cacheCoresComandantes[chave]) {
        return traduzirCores(cacheCoresComandantes[chave]);
    }

    try {
        const resp = await fetch(`https://api.scryfall.com/cards/named?exact=${encodeURIComponent(nomeComandante)}`);
        if (resp.ok) {
            const cartaApi = await resp.json();
            salvarCacheCores(nomeComandante, cartaApi.color_identity || []);
            return traduzirCores(cartaApi.color_identity || []);
        }
    } catch (_) {
        // Fallback caso o Scryfall esteja indisponível
    }

    return nomeComandante;
}

/* ==========================================
   1. GERENCIAMENTO DE MODAIS
   ========================================== */
const modalDeck = document.getElementById('modal-novo-deck');
const btnAbrirDeck = document.getElementById('btn-abrir-modal');
const btnFecharDeck = document.getElementById('btn-fechar-modal');

const modalPasta = document.getElementById('modal-nova-pasta');
const btnAbrirPasta = document.getElementById('btn-nova-pasta');
const btnFecharPasta = document.getElementById('btn-fechar-pasta');

if (btnAbrirDeck) btnAbrirDeck.addEventListener('click', () => modalDeck.showModal());
if (btnAbrirPasta) btnAbrirPasta.addEventListener('click', () => modalPasta.showModal());

if (btnFecharDeck) btnFecharDeck.addEventListener('click', () => modalDeck.close());
if (btnFecharPasta) btnFecharPasta.addEventListener('click', () => modalPasta.close());

function fecharAoClicarFora(modal, evento) {
    const dimensoes = modal.getBoundingClientRect();
    if (
        evento.clientX < dimensoes.left ||
        evento.clientX > dimensoes.right ||
        evento.clientY < dimensoes.top ||
        evento.clientY > dimensoes.bottom
    ) {
        modal.close();
    }
}

if (modalDeck) modalDeck.addEventListener('click', (e) => fecharAoClicarFora(modalDeck, e));
if (modalPasta) modalPasta.addEventListener('click', (e) => fecharAoClicarFora(modalPasta, e));

/* ==========================================
   2. VALIDAÇÃO DE FORMULÁRIOS (PASTAS)
   ========================================== */
const formNovaPasta = document.getElementById('form-nova-pasta');
const inputNomePasta = document.getElementById('pasta-nome');

if (formNovaPasta) {
    formNovaPasta.addEventListener('submit', function(evento) {
        evento.preventDefault();

        const nomeDaPasta = inputNomePasta.value.trim();

        if (nomeDaPasta === '') {
            inputNomePasta.setCustomValidity('Por favor, preencha o nome da pasta.');
            inputNomePasta.reportValidity();
            inputNomePasta.addEventListener('input', function() {
                inputNomePasta.setCustomValidity('');
            }, { once: true });
            return;
        }

        minhasPastas.push({
            id: Date.now(),
            nome: nomeDaPasta
        });

        salvarPastasNoStorage();
        renderizarTabela();
        atualizarSelectPastas();

        modalPasta.close();
        formNovaPasta.reset();
    });
}

/* ==========================================
   3. RENDERIZAÇÃO E EXCLUSÃO (PASTAS E DECKS)
   ========================================== */
function deletarPasta(pasta) {
    const confirmou = confirm(`Deseja excluir a pasta "${pasta.nome}"? Os decks dentro dela voltarão para a tela principal.`);
    if (!confirmou) return;

    minhasPastas = minhasPastas.filter(p => p.id != pasta.id);

    meusDecks.forEach(deck => {
        if (deck.pastaId == pasta.id) {
            deck.pastaId = 'none';
            delete deckPastasMap[deck.id];
        }
    });

    salvarPastasNoStorage();
    atualizarSelectPastas();
    renderizarTabela();
}

async function deletarDeck(deck) {
    const confirmou = confirm(`Tem certeza que deseja excluir o deck "${deck.nome}"? Essa ação apagará o deck e todas as cartas dele do banco de dados.`);
    if (!confirmou) return;

    try {
        const resposta = await fetch(`${API_DECKS_URL}/${deck.id}`, {
            method: 'DELETE'
        });

        if (!resposta.ok && resposta.status !== 204) {
            const erroApi = await resposta.json().catch(() => ({}));
            throw new Error(erroApi.erro || `Erro HTTP: ${resposta.status}`);
        }

        meusDecks = meusDecks.filter(d => d.id !== deck.id);
        delete deckPastasMap[deck.id];
        salvarPastasNoStorage();

        const ultimoVisitado = JSON.parse(localStorage.getItem(STORAGE_ULTIMO_VISITADO_KEY) || 'null');
        if (ultimoVisitado && ultimoVisitado.id == deck.id) {
            localStorage.removeItem(STORAGE_ULTIMO_VISITADO_KEY);
        }

        renderizarTabela();
        await atualizarPainelDeckRecente();

        renderizarTabela();
    } catch (erro) {
        console.error('Erro ao deletar deck:', erro);
        alert(`Não foi possível excluir o deck: ${erro.message}`);
    }
}

function renderizarTabela() {
    tabelaBody.innerHTML = '';

    // A. SE ESTIVER DENTRO DE UMA PASTA: Desenha o botão "Up a level"
    if (pastaAtualId !== null) {
        const trVoltar = document.createElement('tr');
        trVoltar.style.cursor = 'pointer';
        trVoltar.style.backgroundColor = 'rgba(255, 255, 255, 0.05)';
        trVoltar.innerHTML = `
            <td colspan="4" style="color: #bfa6ff; font-weight: bold;">
                ⬆️ Subir um nível (Voltar)
            </td>
        `;
        trVoltar.addEventListener('click', () => {
            pastaAtualId = null;
            renderizarTabela();
        });
        tabelaBody.appendChild(trVoltar);
    }

    // B. SE ESTIVER NA RAIZ: Desenha todas as pastas criadas
    if (pastaAtualId === null) {
        minhasPastas.forEach(pasta => {
            const qtdDecks = meusDecks.filter(deck => deck.pastaId == pasta.id).length;

            const tr = document.createElement('tr');
            tr.style.cursor = 'pointer';
            tr.innerHTML = `
                <td style="color: var(--brand-color); font-weight: bold; max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${pasta.nome}">
                    📁 ${pasta.nome} <span style="color: var(--text-secondary); font-weight: normal;">(${qtdDecks})</span>
                </td>
                <td style="color: var(--text-secondary);">-</td>
                <td style="color: var(--text-secondary);">-</td>
                <td style="color: var(--text-secondary); white-space: nowrap;">
                    <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                        <span>Pasta</span>
                        <button type="button" class="btn-excluir-pasta" title="Excluir pasta" style="background: transparent; border: none; color: #ff6b6b; cursor: pointer; font-size: 1.05em; padding: 2px 4px; flex-shrink: 0;">🗑️</button>
                    </div>
                </td>
            `;

            tr.addEventListener('mouseover', () => tr.style.backgroundColor = 'rgba(255, 255, 255, 0.03)');
            tr.addEventListener('mouseout', () => tr.style.backgroundColor = 'transparent');

            tr.addEventListener('click', () => {
                pastaAtualId = pasta.id;
                renderizarTabela();
            });

            const btnExcluirPasta = tr.querySelector('.btn-excluir-pasta');
            btnExcluirPasta.addEventListener('click', (evento) => {
                evento.stopPropagation();
                deletarPasta(pasta);
            });

            tabelaBody.appendChild(tr);
        });
    }

    // C. DESENHA OS DECKS (Filtrados)
    const decksParaMostrar = meusDecks.filter(deck => {
        if (pastaAtualId === null) {
            return deck.pastaId === 'none' || !deck.pastaId;
        } else {
            return deck.pastaId == pastaAtualId;
        }
    });

    decksParaMostrar.forEach(deck => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="max-width: 220px;">
                <a href="deck.html?id=${deck.id}" title="${deck.nome}" style="display: block; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-primary); text-decoration: none; font-weight: bold;">
                    🃏 ${deck.nome}
                </a>
            </td>
            <td style="white-space: nowrap;">${deck.formato}</td>
            <td style="color: var(--brand-color); font-size: 0.9em;">${deck.cores}</td>
            <td style="white-space: nowrap;">
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                    <time>Agora mesmo</time>
                    <button type="button" class="btn-excluir-deck" title="Excluir deck" style="background: transparent; border: none; color: #ff6b6b; cursor: pointer; font-size: 1.05em; padding: 2px 4px; flex-shrink: 0;">🗑️</button>
                </div>
            </td>
        `;

        tr.addEventListener('mouseover', () => tr.style.backgroundColor = 'rgba(255, 255, 255, 0.05)');
        tr.addEventListener('mouseout', () => tr.style.backgroundColor = 'transparent');

        const btnExcluirDeck = tr.querySelector('.btn-excluir-deck');
        btnExcluirDeck.addEventListener('click', (evento) => {
            evento.stopPropagation();
            deletarDeck(deck);
        });

        tabelaBody.appendChild(tr);
    });
}

/* ==========================================
   4. ATUALIZAÇÃO DO SELECT DE PASTAS
   ========================================== */
function atualizarSelectPastas() {
    const selectPasta = document.getElementById('deck-pasta');
    if (!selectPasta) return;

    selectPasta.innerHTML = '<option value="none">Sem Pasta</option>';

    minhasPastas.forEach(pasta => {
        const option = document.createElement('option');
        option.value = pasta.id;
        option.textContent = pasta.nome;
        selectPasta.appendChild(option);
    });
}

/* ==========================================
   5. AUTOCOMPLETE DO COMANDANTE (SCRYFALL)
   ========================================== */
const inputComandante = document.getElementById('deck-comandante');
const checkComandanteValido = document.getElementById('check-comandante-valido');
const listaSugestoes = document.getElementById('sugestoes-comandante');
let temporizadorBusca;

if (inputComandante) {
    inputComandante.addEventListener('input', function() {
        comandanteSelecionado = null;
        clearTimeout(temporizadorBusca);
        const termo = inputComandante.value.trim();

        if (termo.length < 3) {
            listaSugestoes.style.display = 'none';
            return;
        }

        temporizadorBusca = setTimeout(async () => {
            try {
                const filtro = checkComandanteValido.checked ? ' is:commander' : '';
                const resposta = await fetch(`https://api.scryfall.com/cards/search?q=${encodeURIComponent(termo)}${filtro}`);

                if (!resposta.ok) throw new Error('Nada encontrado');

                const dados = await resposta.json();
                const cartas = dados.data.slice(0, 5);

                listaSugestoes.innerHTML = '';

                cartas.forEach(carta => {
                    const li = document.createElement('li');
                    li.style.padding = '10px';
                    li.style.borderBottom = '1px solid var(--border-color)';
                    li.style.cursor = 'pointer';
                    li.style.display = 'flex';
                    li.style.alignItems = 'center';
                    li.style.gap = '10px';

                    const imgUrl = carta.image_uris
                        ? carta.image_uris.art_crop
                        : (carta.card_faces?.[0]?.image_uris?.art_crop || '');
                    li.innerHTML = `<img src="${imgUrl}" style="width: 30px; height: 30px; border-radius: 50%; object-fit: cover;"> <span>${carta.name}</span>`;

                    li.addEventListener('mouseover', () => li.style.background = 'rgba(255, 255, 255, 0.05)');
                    li.addEventListener('mouseout', () => li.style.background = 'transparent');

                    li.addEventListener('click', () => {
                        inputComandante.value = carta.name;
                        comandanteSelecionado = carta;
                        listaSugestoes.style.display = 'none';
                    });

                    listaSugestoes.appendChild(li);
                });

                listaSugestoes.style.display = 'block';
            } catch (erro) {
                listaSugestoes.style.display = 'none';
            }
        }, 500);
    });

    document.addEventListener('click', (evento) => {
        if (evento.target !== inputComandante) {
            listaSugestoes.style.display = 'none';
        }
    });
}

/* ==========================================
   6. CRIAÇÃO DE DECKS E ATUALIZAÇÃO DO PAINEL
   ========================================== */
const formNovoDeck = document.getElementById('form-novo-deck');
const inputNomeDeck = document.getElementById('deck-nome');

const painelImg = document.getElementById('painel-img');
const painelNome = document.getElementById('painel-nome');
const painelStatus = document.getElementById('painel-status');

const API_DECKS_URL = 'http://localhost:3000/api/decks';

async function buscarArtCropComandante(nomeComandante) {
    if (!nomeComandante) return '';
    try {
        const resp = await fetch(`https://api.scryfall.com/cards/named?exact=${encodeURIComponent(nomeComandante)}`);
        if (!resp.ok) return '';
        const cartaApi = await resp.json();
        return cartaApi.image_uris?.art_crop || cartaApi.card_faces?.[0]?.image_uris?.art_crop || '';
    } catch (_) {
        return '';
    }
}

async function atualizarPainelDeckRecente() {
    const cardLateral = document.querySelector('.decks-recentes article');

    if (meusDecks.length === 0) {
        if (painelNome) painelNome.textContent = 'Nenhum deck selecionado';
        if (painelStatus) painelStatus.textContent = 'Status: -';
        if (painelImg) painelImg.src = 'https://placehold.co/100x100/2ecc71/111?text=D';
        if (cardLateral) {
            cardLateral.style.cursor = 'default';
            cardLateral.onclick = null;
        }
        return;
    }

    const salvo = JSON.parse(localStorage.getItem(STORAGE_ULTIMO_VISITADO_KEY) || 'null');
    const deckEncontrado = salvo ? meusDecks.find(d => d.id == salvo.id) : null;
    const deckAlvo = deckEncontrado || meusDecks[meusDecks.length - 1];

    const totalCartas = deckEncontrado?.totalCartas ?? salvo?.totalCartas ?? 1;
    let imagemPainel = deckEncontrado ? salvo.imagem : '';

    if (!imagemPainel) {
        imagemPainel = await buscarArtCropComandante(deckAlvo.comandante);
    }

    if (painelNome) painelNome.textContent = deckAlvo.nome;
    if (painelStatus) {
        painelStatus.textContent = `${deckAlvo.comandante} • ${totalCartas}/100 cartas`;
    }

    if (painelImg) {
        if (imagemPainel) {
            painelImg.src = imagemPainel;
            painelImg.style.objectFit = 'cover';
        } else {
            const primeiraLetra = deckAlvo.nome.charAt(0).toUpperCase();
            painelImg.src = `https://placehold.co/100x100/2ecc71/111?text=${primeiraLetra}`;
        }
    }

    if (cardLateral) {
        cardLateral.style.cursor = 'pointer';
        cardLateral.title = `Abrir deck "${deckAlvo.nome}"`;
        cardLateral.onclick = () => {
            window.location.href = `deck.html?id=${deckAlvo.id}`;
        };
    }
}

async function carregarDecksDoBanco() {
    carregarPastasSalvas();
    atualizarSelectPastas();

    try {
        const resposta = await fetch(API_DECKS_URL);
        if (!resposta.ok) throw new Error('Erro ao buscar decks');
        const decksApi = await resposta.json();

        meusDecks = await Promise.all(decksApi.map(async (deck) => {
            const pastaSalva = deckPastasMap[deck.id];
            const pastaExiste = minhasPastas.some(p => p.id == pastaSalva);
            const htmlCores = await obterHtmlCoresComandante(deck.comandante);

            return {
                id: deck.id,
                nome: deck.nome,
                comandante: deck.comandante,
                formato: deck.formato,
                cores: htmlCores,
                pastaId: pastaExiste ? pastaSalva : 'none'
            };
        }));

        renderizarTabela();
        await atualizarPainelDeckRecente();
    } catch (erro) {
        console.error('Falha ao carregar decks do servidor:', erro);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', carregarDecksDoBanco);
} else {
    carregarDecksDoBanco();
}

if (formNovoDeck) {
    formNovoDeck.addEventListener('submit', async function(evento) {
        evento.preventDefault();

        const nomeDoDeck = inputNomeDeck.value.trim();
        const comandanteTexto = inputComandante ? inputComandante.value.trim() : '';

        if (nomeDoDeck === '') {
            inputNomeDeck.setCustomValidity('Por favor, dê um nome ao seu deck.');
            inputNomeDeck.reportValidity();
            inputNomeDeck.addEventListener('input', () => inputNomeDeck.setCustomValidity(''), { once: true });
            return;
        }

        if (nomeDoDeck.length > 50) {
            inputNomeDeck.setCustomValidity('O nome do deck deve ter no máximo 50 caracteres.');
            inputNomeDeck.reportValidity();
            inputNomeDeck.addEventListener('input', () => inputNomeDeck.setCustomValidity(''), { once: true });
            return;
        }

        if (comandanteTexto === '') {
            alert('Por favor, informe o comandante do deck antes de criar.');
            return;
        }

        const selectFormato = document.getElementById('deck-formato');
        const formatoEscolhido = selectFormato.options[selectFormato.selectedIndex].text;

        const selectPastaModal = document.getElementById('deck-pasta');
        const pastaEscolhida = selectPastaModal.value;

        let imgDoComandante = '';
        let coresDoDeck = '';

        if (comandanteSelecionado && comandanteSelecionado.name === comandanteTexto) {
            salvarCacheCores(comandanteTexto, comandanteSelecionado.color_identity || []);
            coresDoDeck = traduzirCores(comandanteSelecionado.color_identity);
            if (comandanteSelecionado.image_uris && comandanteSelecionado.image_uris.art_crop) {
                imgDoComandante = comandanteSelecionado.image_uris.art_crop;
            } else if (comandanteSelecionado.card_faces && comandanteSelecionado.card_faces[0].image_uris) {
                imgDoComandante = comandanteSelecionado.card_faces[0].image_uris.art_crop;
            }
        } else {
            coresDoDeck = await obterHtmlCoresComandante(comandanteTexto);
        }

        try {
            const resposta = await fetch(API_DECKS_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    nome: nomeDoDeck,
                    comandante: comandanteTexto,
                    formato: formatoEscolhido,
                    cartas: [{ nome: comandanteTexto, quantidade: 1 }]
                })
            });

            if (!resposta.ok) {
                const erroApi = await resposta.json();
                throw new Error(erroApi.erro || 'Erro ao criar deck no banco.');
            }

            const deckCriado = await resposta.json();

            if (pastaEscolhida && pastaEscolhida !== 'none') {
                deckPastasMap[deckCriado.id] = pastaEscolhida;
                salvarPastasNoStorage();
            }

           meusDecks.push({
                id: deckCriado.id,
                nome: deckCriado.nome,
                comandante: deckCriado.comandante,
                formato: deckCriado.formato,
                cores: coresDoDeck,
                pastaId: pastaEscolhida
            });

            localStorage.setItem(STORAGE_ULTIMO_VISITADO_KEY, JSON.stringify({
                id: deckCriado.id,
                nome: deckCriado.nome,
                comandante: deckCriado.comandante,
                formato: deckCriado.formato,
                imagem: imgDoComandante,
                totalCartas: 1
            }));

            await atualizarPainelDeckRecente();

            painelImg.style.transition = 'box-shadow 0.3s ease';
            painelImg.style.boxShadow = '0 0 20px var(--brand-color)';
            setTimeout(() => painelImg.style.boxShadow = 'none', 800);

            renderizarTabela();
            modalDeck.close();
            formNovoDeck.reset();
            comandanteSelecionado = null;

            if (painelImg) {
                painelImg.style.transition = 'box-shadow 0.3s ease';
                painelImg.style.boxShadow = '0 0 20px var(--brand-color)';
                setTimeout(() => painelImg.style.boxShadow = 'none', 800);
            }

            renderizarTabela();
            modalDeck.close();
            formNovoDeck.reset();
            comandanteSelecionado = null;
        } catch (erro) {
            console.error('Erro ao salvar deck:', erro);
            alert(erro.message);
        }
    });
}