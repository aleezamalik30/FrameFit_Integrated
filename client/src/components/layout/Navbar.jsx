import React from "react";
import { Link } from "react-router-dom";

export default function Navbar() {
  return (
    <header className="ff-nav">
      <div className="ff-nav__inner">
        <Link to="/" className="ff-nav__brand">
          FRAMEFIT
        </Link>
        <nav className="ff-nav__links" aria-label="Primary">
          <Link to="/catalog">Catalog</Link>
          <Link to="/customizer">3D Studio</Link>
          <Link to="/try-on">Try-On</Link>
          <Link to="/favourites">Favourites</Link>
          <Link to="/cart">Cart</Link>
        </nav>
      </div>
    </header>
  );
}