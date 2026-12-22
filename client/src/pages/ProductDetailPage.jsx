
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { api } from '../lib/api.js';
import { assetUrl } from '../lib/frames.js';
import ProductThumb from '../components/ProductThumb.jsx';
import { useCart } from '../state/CartContext.jsx';
import { useAuth } from '../state/AuthContext.jsx';
import TryOnPage from './TryOnPage.jsx';
import { money } from '../config/brand.js';

export default function ProductDetailPage() {
  const { id } = useParams();
  const { add } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useSearchParams();
  const closeTryOn = () => setQuery({}, { replace: true });

  const [frame, setFrame] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(0);
  const [added, setAdded] = useState(false);

  const [isFavourite, setIsFavourite] = useState(false);
  const [favouriteLoading, setFavouriteLoading] = useState(false);

  useEffect(() => {
    let live = true;

    setLoading(true);
    setError('');

    api.frame(id)
      .then(f => {
        if (live) {
          setFrame(f);
          setSelected(0);
        }
      })
      .catch(e => {
        if (live) setError(e.message);
      })
      .finally(() => {
        if (live) setLoading(false);
      });

    return () => {
      live = false;
    };
  }, [id]);

  // Check whether the current product is already a favourite.
  useEffect(() => {
    let live = true;

    setIsFavourite(false);

    if (!user || !frame?._id) {
      return () => {
        live = false;
      };
    }

    api.favourites()
      .then(favourites => {
        if (live) {
          setIsFavourite(
            favourites.some(item => item.frameId === frame._id)
          );
        }
      })
      .catch(e => {
        console.error('Could not load favourites:', e);
      });

    return () => {
      live = false;
    };
  }, [user, frame?._id]);

  const images = useMemo(
    () => frame?.imageUrls?.filter(Boolean) || [],
    [frame]
  );

  const handleFavourite = async () => {
    if (!user) {
      navigate('/login');
      return;
    }

    if (favouriteLoading || !frame) return;

    setFavouriteLoading(true);

    try {
      if (isFavourite) {
        await api.removeFavourite(frame._id);
        setIsFavourite(false);
      } else {
        await api.addFavourite(frame._id);
        setIsFavourite(true);
      }
    } catch (e) {
      alert(e.message || 'Could not update favourites.');
    } finally {
      setFavouriteLoading(false);
    }
  };

  if (loading) {
    return (
      <main className="page">
        <p>Loading product…</p>
      </main>
    );
  }

  if (error || !frame) {
    return (
      <main className="page narrow">
        <h1>Product unavailable</h1>
        <p role="alert">
          {error || 'This frame could not be found.'}
        </p>
        <Link className="btn btn-outline" to="/explore">
          Back to glasses
        </Link>
      </main>
    );
  }

  const canTry = Boolean(frame.modelUrl);

  return (
    <main className="page product-page">
      <nav className="crumbs muted small">
        <Link to="/">Home</Link> /{' '}
        <Link to="/explore">Glasses</Link> / {frame.name}
      </nav>

      <div className="product-detail-grid">
        <section
          className="product-gallery"
          aria-label="Product images"
        >
          <div className="product-main-image">
            {images.length ? (
              <img
                src={assetUrl(images[selected])}
                alt={`${frame.name}, view ${selected + 1}`}
              />
            ) : (
              <ProductThumb
                product={{
                  shape: frame.type,
                  name: frame.name,
                  model: frame.modelUrl
                    ? assetUrl(frame.modelUrl)
                    : '/models/glasses-aviator.glb'
                }}
              />
            )}
          </div>

          {images.length > 1 && (
            <div className="product-thumbnails">
              {images.map((src, i) => (
                <button
                  key={src + i}
                  className={`product-thumb-btn ${
                    selected === i ? 'is-selected' : ''
                  }`}
                  onClick={() => setSelected(i)}
                  aria-label={`Show product image ${i + 1}`}
                >
                  <img src={assetUrl(src)} alt="" />
                </button>
              ))}
            </div>
          )}

          {images.length === 0 && (
            <p className="muted small">
              The shop has not uploaded product photographs yet.
              A model preview is shown instead.
            </p>
          )}
        </section>

        <section className="product-info">
          <p className="eyebrow">
            {frame.type || 'EYEWEAR'}
          </p>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '16px',
              flexWrap: 'wrap'
            }}
          >
            <h1 style={{ margin: 0 }}>{frame.name}</h1>

            <button
              type="button"
              className="btn btn-outline"
              onClick={handleFavourite}
              disabled={favouriteLoading}
              aria-label={
                isFavourite
                  ? 'Remove from favourites'
                  : 'Add to favourites'
              }
              aria-pressed={isFavourite}
              style={{
                minWidth: '48px',
                minHeight: '48px',
                fontSize: '26px',
                color: isFavourite ? '#e63946' : 'inherit',
                borderColor: isFavourite ? '#e63946' : undefined
              }}
            >
              {favouriteLoading ? '…' : isFavourite ? '♥' : '♡'}
            </button>
          </div>

          <p className="product-detail-price">
            {money(frame.price)}
          </p>

          <p className="product-description">
            {frame.description ||
              'A carefully selected frame from our collection.'}
          </p>

          {frame.colours?.length > 0 && (
            <div className="product-attribute">
              <strong>Available frame colours</strong>

              <div className="product-option-list">
                {frame.colours.map(c => (
                  <span
                    className="product-option"
                    key={c.hex}
                  >
                    <i
                      className="dot"
                      style={{ background: c.hex }}
                    />
                    {c.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {frame.lensTints?.length > 0 && (
            <div className="product-attribute">
              <strong>Lens options</strong>

              <div className="product-option-list">
                {frame.lensTints.map(c => (
                  <span
                    className="product-option"
                    key={c.hex}
                  >
                    <i
                      className="dot"
                      style={{ background: c.hex }}
                    />
                    {c.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="product-purchase">
            <button
              className="btn btn-primary"
              onClick={() => {
                add(frame);
                setAdded(true);
              }}
            >
              Add to cart
            </button>

            {added && (
              <p className="success-note" role="status">
                Added to your cart.
              </p>
            )}

            {canTry ? (
              <Link
                className="btn btn-outline"
                to="?tryon=1"
              >
                Try on virtually
              </Link>
            ) : (
              <p className="muted small">
                Virtual try-on is not available for this product yet.
              </p>
            )}
          </div>

          <div className="product-trust">
            <p>✓ Product details and photos provided by the shop</p>
            <p>✓ Virtual try-on available on supported frames</p>
            <p>✓ Your cart is saved in this browser for this demo</p>
          </div>
        </section>
      </div>
      {canTry && query.has('tryon') && (
        <dialog className="tryon-modal" ref={d => d && !d.open && d.showModal()} onCancel={e => { e.preventDefault(); closeTryOn(); }} aria-label="Virtual try-on">
          <button className="btn btn-outline tryon-close" onClick={closeTryOn}>Close</button>
          <TryOnPage />
        </dialog>
      )}
    </main>
  );
}
