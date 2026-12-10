import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { HomePage } from "./pages/HomePage";
import Navbar from './components/Navbar';
import DeckBuilderPage from './pages/DeckBuilderPage';
import MeusDecksPage from './pages/MeusDecksPage';

export default function App() {
  return (
    <BrowserRouter>
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        <Navbar />

        <main style={{ flex: 1 }}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/meus-decks" element={<MeusDecksPage />} />
            <Route path="/deck/:id" element={<DeckBuilderPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        <footer
          style={{
            textAlign: 'center',
            padding: '1.2rem',
            backgroundColor: '#18191d',
            borderTop: '1px solid #2c2e35',
            color: '#a1a1aa',
            fontSize: '0.85rem',
          }}
        >
          <p style={{ margin: 0 }}>&copy; 2026 Deckonomicon. Todos os direitos reservados.</p>
        </footer>
      </div>
    </BrowserRouter>
  );
}