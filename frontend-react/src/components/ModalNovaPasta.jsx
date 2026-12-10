import { useEffect, useRef, useState } from 'react';

export default function ModalNovaPasta({ aberto, onFechar, onCriarPasta }) {
  const dialogRef = useRef(null);
  const [nome, setNome] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (aberto && !dialog.open) {
      dialog.showModal();
    } else if (!aberto && dialog.open) {
      dialog.close();
    }
  }, [aberto]);

  function handleSubmit(evento) {
    evento.preventDefault();
    if (!nome.trim()) return;
    onCriarPasta(nome.trim());
    setNome('');
    onFechar();
  }

  return (
    <dialog ref={dialogRef} className="modal-criacao" onClose={onFechar}>
      <div className="modal-header">
        <h2>Criar Nova Pasta</h2>
        <button type="button" className="btn-fechar" onClick={onFechar}>
          &times;
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="input-group">
          <label htmlFor="pasta-nome">Nome da Pasta</label>
          <input
            id="pasta-nome"
            type="text"
            maxLength={35}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex: Decks Competitivos"
            required
          />
        </div>

        <div className="modal-footer">
          <button type="submit" className="btn-criar-deck">
            Criar Pasta
          </button>
        </div>
      </form>
    </dialog>
  );
}