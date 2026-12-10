/* ==========================================
   0. BANCO DE DADOS E ESTADO
   ========================================== */
let deckCartas = []; // Array que vai guardar as cartas do deck atual
let cartaSelecionadaBusca = null;

// IDs do DOM
const inputBusca = document.getElementById('busca-carta');
const listaSugestoes = document.getElementById('sugestoes-carta');
const formAdicionar = document.getElementById('form-adicionar-carta');
const containerLista = document.getElementById('container-lista-cartas');

// IDs do Painel Lateral
const painelTitulo = document.getElementById('painel-titulo');
const painelImg = document.getElementById('painel-img');
const painelNome = document.getElementById('painel-nome');
const painelTotal = document.getElementById('painel-total');
const painelValor = document.getElementById('painel-valor');


/* ==========================================
   1. AUTOCOMPLETE (SCRYFALL)
   ========================================== */
let temporizadorBusca;

inputBusca.addEventListener('input', function() {
    cartaSelecionadaBusca = null; 
    clearTimeout(temporizadorBusca);
    const termo = inputBusca.value.trim();

    if (termo.length < 3) {
        listaSugestoes.style.display = 'none';
        return;
    }

    temporizadorBusca = setTimeout(async () => {
        try {
            console.log(`🔎 Buscando na API por: "${termo}"`);
            const resposta = await fetch(`https://api.scryfall.com/cards/search?q=name%3A${encodeURIComponent(termo)}`);
            
            if (!resposta.ok) throw new Error('Nada encontrado ou erro na API');
            
            const dados = await resposta.json();
            const cartas = dados.data.slice(0, 5); 
            
            console.log("✅ Sugestões retornadas pelo Scryfall:", cartas.map(c => c.name));
            
            listaSugestoes.innerHTML = ''; 
            
            cartas.forEach(carta => {
                const li = document.createElement('li');
                li.style.padding = '10px';
                li.style.borderBottom = '1px solid var(--border-color)';
                li.style.cursor = 'pointer';
                li.style.display = 'flex';
                li.style.alignItems = 'center';
                li.style.gap = '10px';
                
                const imgUrl = carta.image_uris ? carta.image_uris.art_crop : (carta.card_faces ? carta.card_faces[0].image_uris.art_crop : '');
                li.innerHTML = `<img src="${imgUrl}" style="width: 30px; height: 30px; border-radius: 50%; object-fit: cover;"> <span>${carta.name}</span>`;
                
                li.addEventListener('mouseover', () => li.style.background = 'rgba(255, 255, 255, 0.05)');
                li.addEventListener('mouseout', () => li.style.background = 'transparent');

                li.addEventListener('click', () => {
                    inputBusca.value = carta.name; 
                    cartaSelecionadaBusca = carta; 
                    console.log("🎯 Carta selecionada para adicionar:", carta.name);
                    listaSugestoes.style.display = 'none'; 
                });
                
                listaSugestoes.appendChild(li);
            });
            
            listaSugestoes.style.display = 'block'; 
            
        } catch (erro) {
            console.warn("❌ Erro na busca:", erro.message);
            listaSugestoes.style.display = 'none';
        }
    }, 500); 
});

document.addEventListener('click', (evento) => {
    if (evento.target !== inputBusca) {
        listaSugestoes.style.display = 'none';
    }
});

/* ==========================================
   2. TRADUTOR E AGRUPADOR DE CATEGORIAS
   ========================================== */
function obterCategoria(typeLine) {
    if (!typeLine) return 'Outros';
    const linha = typeLine.toLowerCase();
    
    if (linha.includes('creature')) return 'Criaturas';
    if (linha.includes('planeswalker')) return 'Planeswalkers';
    if (linha.includes('instant')) return 'Mágicas Instantâneas';
    if (linha.includes('sorcery')) return 'Feitiços';
    if (linha.includes('artifact')) return 'Artefatos';
    if (linha.includes('enchantment')) return 'Encantamentos';
    if (linha.includes('land')) return 'Terrenos';
    
    return 'Outros';
}

/* ==========================================
   3. ADICIONAR CARTA AO DECK
   ========================================== */
const inputQtd = document.getElementById('qtd-carta');

formAdicionar.addEventListener('submit', function(evento) {
    evento.preventDefault();
    
    if (!cartaSelecionadaBusca) {
        alert('Por favor, selecione uma carta da lista suspensa antes de adicionar.');
        return;
    }

    const qtdDesejada = parseInt(inputQtd.value) || 1;
    const carta = cartaSelecionadaBusca;
    const categoriaStr = obterCategoria(carta.type_line);
    
    const precoStr = carta.prices?.usd || carta.prices?.usd_foil || "0";
    const precoCard = parseFloat(precoStr) || 0;
    
    let imagemCompleta = '';
    if (carta.image_uris && carta.image_uris.normal) {
        imagemCompleta = carta.image_uris.normal;
    } else if (carta.card_faces && carta.card_faces[0].image_uris) {
        imagemCompleta = carta.card_faces[0].image_uris.normal;
    }

    const ehComandante = deckAtual && carta.name.toLowerCase() === deckAtual.comandante.toLowerCase();
    const categoriaFinal = ehComandante ? 'Comandante' : categoriaStr;

    const indexExistente = deckCartas.findIndex(c => c.nome.toLowerCase() === carta.name.toLowerCase());
    
    if (indexExistente >= 0) {
        if (!ehComandante) {
            deckCartas[indexExistente].quantidade += qtdDesejada;
        }
    } else {
        deckCartas.push({
            id: carta.id,
            nome: carta.name,
            categoria: categoriaFinal,
            preco: precoCard,
            imagem: imagemCompleta,
            tipoOriginal: carta.type_line,
            quantidade: ehComandante ? 1 : qtdDesejada
        });
    }

    inputBusca.value = '';
    inputQtd.value = 1; 
    cartaSelecionadaBusca = null;
    
    renderizarListaCartas();
    atualizarEstatisticas();
    salvarDeckAutomaticamente();
});

/* ==========================================
   3.5 ADICIONAR TERRENOS BÁSICOS (ACESSO RÁPIDO)
   ========================================== */
const botoesTerreno = document.querySelectorAll('.btn-add-terreno');

botoesTerreno.forEach(botao => {
    // Efeito de hover (opcional, só para ficar bonito)
    botao.addEventListener('mouseover', () => botao.style.opacity = '0.8');
    botao.addEventListener('mouseout', () => botao.style.opacity = '1');

    botao.addEventListener('click', async () => {
        const nomeTerreno = botao.getAttribute('data-land');
        const qtdDesejada = parseInt(inputQtd.value) || 1;
        
        try {
            // Requisição exata e direta: não tem erro, traz exatamente a carta oficial
            const resposta = await fetch(`https://api.scryfall.com/cards/named?exact=${nomeTerreno}`);
            if (!resposta.ok) throw new Error('Erro ao buscar o terreno');
            
            const carta = await resposta.json();
            
            const precoStr = carta.prices?.usd || carta.prices?.usd_foil || "0";
            const precoCard = parseFloat(precoStr) || 0;
            
            let imagemCompleta = '';
            if (carta.image_uris && carta.image_uris.normal) {
                imagemCompleta = carta.image_uris.normal;
            }
            
            // Verifica se já temos este terreno básico no deck
            const indexExistente = deckCartas.findIndex(c => c.nome === carta.name);
            
            if (indexExistente >= 0) {
                deckCartas[indexExistente].quantidade += qtdDesejada;
            } else {
                deckCartas.push({
                    id: carta.id,
                    nome: carta.name,
                    categoria: 'Terrenos', // Forçamos a categoria direto para Terrenos
                    preco: precoCard,
                    imagem: imagemCompleta,
                    tipoOriginal: carta.type_line,
                    quantidade: qtdDesejada
                });
            }
            
            // Reseta a caixinha e atualiza a tela
            inputQtd.value = 1; 
            renderizarListaCartas();
            atualizarEstatisticas();
            salvarDeckAutomaticamente();
            
        } catch (erro) {
            console.error('Falha ao adicionar terreno:', erro);
            alert('Não foi possível conectar com o Scryfall para adicionar o terreno.');
        }
    });
});

/* ==========================================
   4. RENDERIZAÇÃO E INTERATIVIDADE
   ========================================== */
function renderizarListaCartas() {
    containerLista.innerHTML = '';
    
    const categoriasAgrupadas = {};
    deckCartas.forEach(carta => {
        if (!categoriasAgrupadas[carta.categoria]) categoriasAgrupadas[carta.categoria] = [];
        categoriasAgrupadas[carta.categoria].push(carta);
    });

    const ordemDesejada = [
        'Comandante',
        'Criaturas',
        'Feitiços',
        'Mágicas Instantâneas',
        'Artefatos',
        'Encantamentos',
        'Terrenos',
        'Planeswalkers',
        'Outros'
    ];

    const categoriasOrdenadas = Object.entries(categoriasAgrupadas).sort((a, b) => {
        let indexA = ordemDesejada.indexOf(a[0]);
        let indexB = ordemDesejada.indexOf(b[0]);
        
        if (indexA === -1) indexA = 999;
        if (indexB === -1) indexB = 999;
        
        return indexA - indexB;
    });

    for (const [nomeCategoria, cartasDaCategoria] of categoriasOrdenadas) {
        const totalCartasCategoria = cartasDaCategoria.reduce((acc, c) => acc + c.quantidade, 0);
        
        const section = document.createElement('section');
        section.className = 'categoria';
        section.style.marginBottom = '20px';
        
        section.innerHTML = `<h3 style="color: var(--brand-color); border-bottom: 1px solid var(--border-color); padding-bottom: 5px;">${nomeCategoria} (${totalCartasCategoria})</h3>`;
        
        const ul = document.createElement('ul');
        ul.style.listStyle = 'none';
        ul.style.padding = '0';
        ul.style.marginTop = '10px';

        cartasDaCategoria.forEach(carta => {
            const li = document.createElement('li');
            li.style.cursor = 'pointer';
            li.style.padding = '8px 5px';
            li.style.borderBottom = '1px solid rgba(255,255,255,0.05)';
            li.style.display = 'flex';
            li.style.justifyContent = 'space-between';
            li.style.alignItems = 'center';

            const ehComandante = carta.categoria === 'Comandante';

            li.innerHTML = `
                <div style="display: flex; align-items: center; flex-grow: 1; gap: 10px;">
                    <input type="number" class="input-qtd-lista" value="${carta.quantidade}" min="0" ${ehComandante ? 'disabled' : ''} style="width: 50px; text-align: center; border-radius: 4px; border: 1px solid var(--border-color); background: var(--surface-color); color: var(--brand-color); font-weight: bold; padding: 2px;">
                    <span>${carta.nome}</span>
                </div>
                <span style="color: var(--text-secondary); margin-right: 15px;">$ ${(carta.preco * carta.quantidade).toFixed(2)}</span>
                ${ehComandante ? '' : '<button class="btn-remover" style="background: transparent; border: none; color: #ff6b6b; cursor: pointer; font-weight: bold; font-size: 1.2em; padding: 0 5px;" title="Remover carta do deck">&times;</button>'}
            `;
            
            li.addEventListener('mouseover', () => li.style.backgroundColor = 'rgba(255, 255, 255, 0.05)');
            li.addEventListener('mouseout', () => li.style.backgroundColor = 'transparent');
            
            // Mostrar a carta no painel lateral
            li.addEventListener('click', () => {
                painelTitulo.textContent = carta.tipoOriginal; 
                painelImg.src = carta.imagem;
                painelImg.style.width = '100%';
                painelImg.style.borderRadius = '4.75% / 3.5%'; 
                painelNome.textContent = carta.nome;
            });

            // Evento para quando muda o número na caixinha
            const inputQtdLista = li.querySelector('.input-qtd-lista');
            inputQtdLista.addEventListener('click', (eventoInput) => eventoInput.stopPropagation());
            
            inputQtdLista.addEventListener('change', (eventoInput) => {
                const novaQtd = parseInt(eventoInput.target.value) || 0;
                const indexCarta = deckCartas.findIndex(c => c.id === carta.id);
                
                if (indexCarta >= 0) {
                    if (novaQtd <= 0) {
                        deckCartas.splice(indexCarta, 1);
                    } else {
                        deckCartas[indexCarta].quantidade = novaQtd;
                    }
                    renderizarListaCartas();
                    atualizarEstatisticas();
                    salvarDeckAutomaticamente();
                }
            });

            // Botão X para remover a carta (não existe para o comandante)
            const btnRemover = li.querySelector('.btn-remover');
            if (btnRemover) {
                btnRemover.addEventListener('click', (eventoBotao) => {
                    eventoBotao.stopPropagation();
                    
                    const indexCarta = deckCartas.findIndex(c => c.id === carta.id);
                    if (indexCarta >= 0) {
                        deckCartas.splice(indexCarta, 1);
                        renderizarListaCartas();
                        atualizarEstatisticas();
                        salvarDeckAutomaticamente();
                    }
                });
            }

            ul.appendChild(li);
        });

        section.appendChild(ul);
        containerLista.appendChild(section);
    }
}

const STORAGE_ULTIMO_VISITADO_KEY = 'deckonomicon_ultimo_deck_visitado';
let imagemArtCropComandante = '';

function registrarUltimoDeckVisitado() {
    if (!deckAtual) return;
    const totalCartas = deckCartas.reduce((acc, c) => acc + c.quantidade, 0);

    localStorage.setItem(STORAGE_ULTIMO_VISITADO_KEY, JSON.stringify({
        id: deckAtual.id,
        nome: deckAtual.nome,
        comandante: deckAtual.comandante,
        formato: deckAtual.formato,
        imagem: imagemArtCropComandante,
        totalCartas
    }));
}

function atualizarEstatisticas() {
    const totalCartas = deckCartas.reduce((acc, c) => acc + c.quantidade, 0);
    const valorTotal = deckCartas.reduce((acc, c) => acc + (c.quantidade * c.preco), 0);

    painelTotal.textContent = `Total de Cartas: ${totalCartas}`;
    painelValor.textContent = `Valor Estimado: $ ${valorTotal.toFixed(2)}`;
}

const API_DECKS_URL = 'http://localhost:3000/api/decks';
const paramsUrl = new URLSearchParams(window.location.search);
let deckIdAtual = paramsUrl.get('id');
let deckAtual = null;

let salvandoEmAndamento = false;
let salvamentoPendente = false;

function atualizarStatusSalvamento(texto, cor = 'var(--text-secondary)') {
    const statusEl = document.getElementById('status-salvamento');
    if (statusEl) {
        statusEl.textContent = texto;
        statusEl.style.color = cor;
    }
}

async function salvarDeckAutomaticamente() {
    if (!deckIdAtual || !deckAtual) return;

    if (salvandoEmAndamento) {
        salvamentoPendente = true;
        return;
    }

    salvandoEmAndamento = true;
    atualizarStatusSalvamento('Salvando alterações...', '#f1c40f');

    const cartasPayload = deckCartas.map(carta => ({
        nome: carta.nome,
        quantidade: carta.quantidade
    }));

    try {
        const resposta = await fetch(`${API_DECKS_URL}/${deckIdAtual}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                nome: deckAtual.nome,
                comandante: deckAtual.comandante,
                formato: deckAtual.formato,
                cartas: cartasPayload
            })
        });

        if (!resposta.ok) {
            const erroApi = await resposta.json();
            throw new Error(erroApi.erro || `Erro HTTP: ${resposta.status}`);
        }

        deckAtual = await resposta.json();
        atualizarStatusSalvamento('Salvo automaticamente ✓', 'var(--brand-color)');
    } catch (erro) {
        console.error('Falha no auto-save:', erro);
        atualizarStatusSalvamento('Erro ao salvar no banco ✕', '#ff6b6b');
    } finally {
        salvandoEmAndamento = false;
        if (salvamentoPendente) {
            salvamentoPendente = false;
            salvarDeckAutomaticamente();
        }
    }
}

async function buscarDadosScryfall(nomeCarta) {
    const respScryfall = await fetch(`https://api.scryfall.com/cards/named?exact=${encodeURIComponent(nomeCarta)}`);
    if (!respScryfall.ok) return null;
    return await respScryfall.json();
}

async function carregarDeckDoBanco() {
    try {
        if (!deckIdAtual) {
            const respLista = await fetch(API_DECKS_URL);
            if (!respLista.ok) return;
            const lista = await respLista.json();
            if (lista.length === 0) return;
            deckIdAtual = lista[lista.length - 1].id;
            window.history.replaceState({}, '', `?id=${deckIdAtual}`);
        }

        const resposta = await fetch(`${API_DECKS_URL}/${deckIdAtual}`);
        if (!resposta.ok) throw new Error('Deck não encontrado no banco.');

        deckAtual = await resposta.json();
        painelNome.textContent = deckAtual.nome;
        painelTitulo.textContent = `Comandante: ${deckAtual.comandante}`;

        const listaParaCarregar = [...deckAtual.cartas];
        let precisaSincronizarComandante = false;

        if (deckAtual.comandante) {
            const jaTemComandante = listaParaCarregar.some(
                c => c.nome.toLowerCase() === deckAtual.comandante.toLowerCase()
            );
            if (!jaTemComandante) {
                listaParaCarregar.unshift({ nome: deckAtual.comandante, quantidade: 1 });
                precisaSincronizarComandante = true;
            }
        }

        deckCartas = [];

        for (const cartaBanco of listaParaCarregar) {
            const ehComandante = deckAtual.comandante &&
                cartaBanco.nome.toLowerCase() === deckAtual.comandante.toLowerCase();

            try {
                const cartaApi = await buscarDadosScryfall(cartaBanco.nome);
                if (cartaApi) {
                    const precoStr = cartaApi.prices?.usd || cartaApi.prices?.usd_foil || "0";
                    let img = '';
                    if (cartaApi.image_uris?.normal) {
                        img = cartaApi.image_uris.normal;
                    } else if (cartaApi.card_faces?.[0]?.image_uris?.normal) {
                        img = cartaApi.card_faces[0].image_uris.normal;
                    }

                    if (ehComandante) {
                        imagemArtCropComandante =
                            cartaApi.image_uris?.art_crop ||
                            cartaApi.card_faces?.[0]?.image_uris?.art_crop ||
                            img;

                        if (img) {
                            painelImg.src = img;
                            painelImg.style.width = '100%';
                            painelImg.style.borderRadius = '4.75% / 3.5%';
                        }
                    }

                    deckCartas.push({
                        id: cartaApi.id,
                        nome: cartaApi.name,
                        categoria: ehComandante ? 'Comandante' : obterCategoria(cartaApi.type_line),
                        preco: parseFloat(precoStr) || 0,
                        imagem: img,
                        tipoOriginal: cartaApi.type_line,
                        quantidade: ehComandante ? 1 : cartaBanco.quantidade
                    });
                    continue;
                }
            } catch (_) {
                // Fallback caso o Scryfall falhe
            }

            deckCartas.push({
                id: `db-${cartaBanco.id || cartaBanco.nome}`,
                nome: cartaBanco.nome,
                categoria: ehComandante ? 'Comandante' : 'Outros',
                preco: 0,
                imagem: '',
                tipoOriginal: '',
                quantidade: ehComandante ? 1 : cartaBanco.quantidade
            });
        }

        renderizarListaCartas();
        atualizarEstatisticas();

        if (precisaSincronizarComandante) {
            await salvarDeckAutomaticamente();
        }
    } catch (erro) {
        console.error('Erro ao carregar deck:', erro);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', carregarDeckDoBanco);
} else {
    carregarDeckDoBanco();
}