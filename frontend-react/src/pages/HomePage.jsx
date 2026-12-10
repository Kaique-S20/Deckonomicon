import { useState } from "react";
import "./HomePage.css";

function renderizarMana(manaCost) {
    if (!manaCost) return null;

    const simbolos = manaCost.match(/\{([^}]+)\}/g);
    if (!simbolos) return null;

    return simbolos.map((token, index) => {
        const codigo = token.replace(/[{}]/g, "").replace("/", "");
        return (
            <img
                key={`${codigo}-${index}`}
                src={`https://svgs.scryfall.io/card-symbols/${codigo}.svg`}
                alt={token}
                className="mana-icone"
            />
        );
    });
}

export function HomePage() {
    const [termo, setTermo] = useState("");
    const [resultados, setResultados] = useState([]);
    const [carregando, setCarregando] = useState(false);
    const [erro, setErro] = useState("");

    async function handlePesquisar(e) {
        e.preventDefault();
        const consulta = termo.trim();
        if (!consulta) return;

        setCarregando(true);
        setErro("");

        try {
            const resposta = await fetch(
                `https://api.scryfall.com/cards/search?q=${encodeURIComponent(consulta)}`
            );

            if (!resposta.ok) {
                if (resposta.status === 404) {
                    setResultados([]);
                    setErro("Nenhuma carta encontrada para essa busca.");
                    return;
                }
                throw new Error("Falha ao consultar a API de cartas.");
            }

            const dados = await resposta.json();
            setResultados((dados.data || []).slice(0, 10));
        } catch (err) {
            setResultados([]);
            setErro(err.message || "Erro ao buscar cartas.");
        } finally {
            setCarregando(false);
        }
    }

    function handleLimpar() {
        setTermo("");
        setResultados([]);
        setErro("");
    }

    return (
        <section className="home-container">
            <div className="home-card">
                <h1 className="home-titulo">DECKONOMICON</h1>
                <p className="home-subtitulo">
                    A sua plataforma definitiva para construir decks de Magic: The Gathering
                </p>

                <form onSubmit={handlePesquisar} className="home-form">
                    <label htmlFor="busca-carta" className="home-label">
                        O que você está procurando?
                    </label>

                    <div className="input-wrapper">
                        <input
                            id="busca-carta"
                            type="text"
                            value={termo}
                            onChange={(e) => setTermo(e.target.value)}
                            placeholder="Ex: Ygra, Eater of All..."
                            className="home-input"
                        />
                        {termo && (
                            <button
                                type="button"
                                onClick={handleLimpar}
                                className="btn-limpar"
                                aria-label="Limpar busca"
                            >
                                &times;
                            </button>
                        )}
                    </div>

                    <button type="submit" className="btn-pesquisar" disabled={carregando}>
                        {carregando ? "Pesquisando..." : "Pesquisar"}
                    </button>
                </form>

                {erro && <p className="home-mensagem-erro">{erro}</p>}

                {resultados.length > 0 && (
                    <ul className="lista-resultados">
                        {resultados.map((carta) => {
                            const arte =
                                carta.image_uris?.art_crop ||
                                carta.card_faces?.[0]?.image_uris?.art_crop;
                            const mana =
                                carta.mana_cost ||
                                carta.card_faces?.[0]?.mana_cost;
                            const preco = carta.prices?.usd
                                ? `$ ${carta.prices.usd}`
                                : "Sem preço USD";

                            return (
                                <li key={carta.id} className="resultado-item">
                                    <div className="resultado-esquerda">
                                        {arte ? (
                                            <img
                                                src={arte}
                                                alt={carta.name}
                                                className="carta-thumb"
                                            />
                                        ) : (
                                            <div className="carta-thumb placeholder" />
                                        )}
                                        <div className="carta-info">
                                            <span className="carta-nome">{carta.name}</span>
                                            <span className="carta-preco">{preco}</span>
                                        </div>
                                    </div>

                                    <div className="carta-mana">
                                        {renderizarMana(mana)}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </section>
    );
}

export default HomePage;