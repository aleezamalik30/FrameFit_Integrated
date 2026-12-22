import React, { useState } from "react";
import { Link } from "react-router-dom";

const MARQUEE_ITEMS = [
  "RIMLESS SERIES",
  "FF-HIKARI RIMLESS",
  "FF-HIKARI RIMLESS",
  "OPTICAL PRECISION",
];

const FEATURED_CELLS = [
  { id: "ff-02", label: "FF-02 LIGHT SERIES", price: "$150", to: "/customizer" },
  { id: "ff-03", label: "FF-03 MINIMAL EDGE", price: "$130", to: "/catalog" },
  { id: "ff-01", label: "FF-01 TITANIUM FRAME", price: "$180", to: "/try-on" },
];

export default function HomePage() {
  const [email, setEmail] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [joined, setJoined] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim() || !agreed) return;
    setJoined(true);
    setEmail("");
  };

  return (
    <main>
      <div className="ff-marquee" aria-label="Featured eyewear collections">
        <div className="ff-marquee__track">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <span key={`${item}-${idx}`}>· {item}</span>
          ))}
        </div>
      </div>

      <section className="ff-hero-split">
        <div>
          <p style={{ fontSize: "0.75rem", letterSpacing: "0.14em", opacity: 0.7 }}>
            (FF-HIKARI)
          </p>
          <h1 className="ff-hero-title">
            Refined
            <br />
            Everyday
            <br />
            Precision
          </h1>
        </div>

        <div className="ff-hero-media ff-fx-stage ff-fx-dots ff-fx-blur-edge">
          <div style={{ textAlign: "center", zIndex: 1 }}>
            <div style={{ fontSize: "0.75rem", letterSpacing: "0.14em", marginBottom: "0.5rem" }}>
              REAL-TIME 3D &amp; TRY-ON
            </div>
            <Link to="/try-on" className="ff-btn-outline">
              Launch Try-On
            </Link>
          </div>
        </div>

        <div style={{ display: "grid", gap: "1rem" }}>
          <p style={{ margin: 0, fontSize: "0.85rem", lineHeight: 1.55, color: "var(--ink-secondary)" }}>
            Lightweight comfort with a quiet, modern presence—engineered to stay effortless across
            3D customization and live fitting.
          </p>
          <div>
            <Link to="/catalog" className="ff-btn-outline">
              Shop Now
            </Link>
          </div>
        </div>
      </section>

      <section className="ff-container" style={{ marginBottom: "2.5rem" }}>
        <div className="ff-card-grid">
          {FEATURED_CELLS.map((cell) => (
            <div key={cell.id} className="ff-card-cell">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                }}
              >
                <span>{cell.label}</span>
                <span>{cell.price}</span>
              </div>
              <Link to={cell.to} className="ff-btn-outline" style={{ width: "100%" }}>
                Open
              </Link>
            </div>
          ))}
        </div>
      </section>

      <section className="ff-campaign-banner ff-fx-stage ff-fx-dots ff-fx-blur-edge">
        <form className="ff-campaign-card" onSubmit={handleSubmit}>
          <h2
            style={{
              margin: 0,
              fontFamily: "var(--font-display)",
              fontSize: "clamp(1.6rem, 3vw, 2.4rem)",
              lineHeight: 1.05,
              textTransform: "uppercase",
            }}
          >
            More styles are coming designed to evolve with you.
          </h2>
          <input
            type="email"
            className="ff-campaign-input"
            placeholder="Enter your email here"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <label className="ff-campaign-check">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              required
            />
            <span>I agree with Privacy Policy &amp; Terms Condition</span>
          </label>
          <button
            type="submit"
            className="ff-btn-outline"
            style={{ background: "#ffffff", color: "var(--ink-primary)", width: "fit-content" }}
          >
            {joined ? "Joined" : "Join the List"}
          </button>
        </form>
      </section>
    </main>
  );
}