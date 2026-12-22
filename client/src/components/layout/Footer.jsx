import React from "react";
import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="ff-footer-navy">
      <div className="ff-footer-grid">
        <div>
          <p style={{ margin: "0 0 1.25rem", maxWidth: "34ch", lineHeight: 1.5 }}>
            FRAMEFIT CREATES EYEWEAR FOR CLARITY IN FORM, FUNCTION, AND EVERYDAY LIFE.
          </p>
          <div
            style={{
              fontFamily: "var(--font-display)",
              fontSize: "2.2rem",
              letterSpacing: "0.06em",
            }}
          >
            FRAMEFIT
          </div>
        </div>

        <div>
          <h4 style={{ margin: "0 0 0.75rem", fontSize: "0.8rem", letterSpacing: "0.08em" }}>
            SHOP
          </h4>
          <ul className="ff-footer-links">
            <li><Link to="/catalog">Optical Frames</Link></li>
            <li><Link to="/customizer">3D Studio</Link></li>
            <li><Link to="/try-on">Virtual Try-On</Link></li>
            <li><Link to="/favourites">Favourites</Link></li>
            <li><Link to="/saved">Saved</Link></li>
            <li><Link to="/cart">Cart</Link></li>
          </ul>
        </div>

        <div>
          <h4 style={{ margin: "0 0 0.75rem", fontSize: "0.8rem", letterSpacing: "0.08em" }}>
            COLLECTIONS
          </h4>
          <ul className="ff-footer-links">
            <li><Link to="/catalog?series=rimless">Rimless Series</Link></li>
            <li><Link to="/catalog?series=light">Light Series</Link></li>
            <li><Link to="/catalog?series=minimal">Minimal Edge</Link></li>
            <li><Link to="/catalog?series=gold">Gold Frames</Link></li>
          </ul>
        </div>

        <div>
          <h4 style={{ margin: "0 0 0.75rem", fontSize: "0.8rem", letterSpacing: "0.08em" }}>
            SUPPORT
          </h4>
          <ul className="ff-footer-links">
            <li><Link to="/try-on">Fit Guide</Link></li>
            <li><Link to="/shared">Shared Builds</Link></li>
            <li><Link to="/auth">Account</Link></li>
            <li><Link to="/admin">Admin</Link></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}