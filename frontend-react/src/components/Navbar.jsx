import { Link } from "react-router-dom";

export default function Navbar() {
  return (
    <header
      className="top-nav"
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "1rem 2rem",
        backgroundColor: "#18191d",
        borderBottom: "1px solid #2c2e35",
      }}
    >
      <Link
        to="/"
        className="brand"
        style={{
          color: "#b4f344",
          fontWeight: "800",
          fontSize: "1.2rem",
          textDecoration: "none",
          letterSpacing: "0.5px",
        }}
      >
        DECKONOMICON
      </Link>

      <nav
        className="nav-links"
        style={{
          display: "flex",
          alignItems: "center",
          gap: "1.5rem",
        }}
      >
        <Link to="/" style={{ color: "#f4f4f5", textDecoration: "none", fontWeight: "600" }}>
          Home
        </Link>
        <Link to="/meus-decks" style={{ color: "#f4f4f5", textDecoration: "none", fontWeight: "600" }}>
          Meus Decks
        </Link>
      </nav>
    </header>
  );
}