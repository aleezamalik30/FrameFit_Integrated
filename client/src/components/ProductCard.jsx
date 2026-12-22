
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import ProductThumb from './ProductThumb.jsx';
import { colorName, money } from '../config/brand.js';
import { useAuth } from '../state/AuthContext.jsx';
import { api } from '../lib/api.js';
import { assetUrl } from '../lib/frames.js';

export default function ProductCard({ product }) {
  const shown = (product.colors || []).slice(0, 4);
  const extra = (product.colors || []).length - shown.length;

  const { user } = useAuth();
  const nav = useNavigate();

  const [busy, setBusy] = useState(false);
  const [isFavourite, setIsFavourite] = useState(false);

  // Check whether this product is already in favourites.
  useEffect(() => {
    let active = true;

    if (!user) {
      setIsFavourite(false);
      return () => {
        active = false;
      };
    }

    api.favourites()
      .then(favourites => {
        if (!active) return;

        setIsFavourite(
          favourites.some(item => item.frameId === product.id)
        );
      })
      .catch(error => {
        console.error('Could not load favourites:', error);
      });

    return () => {
      active = false;
    };
  }, [user, product.id]);

  // Add or remove favourite without opening product details.
  const favourite = async event => {
    event.preventDefault();
    event.stopPropagation();

    if (busy) return;

    if (!user) {
      nav('/login');
      return;
    }

    setBusy(true);

    try {
      if (isFavourite) {
        await api.removeFavourite(product.id);
        setIsFavourite(false);
      } else {
        await api.addFavourite(product.id);
        setIsFavourite(true);
      }
    } catch (error) {
      alert(error.message || 'Could not update favourites.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="card">
      {product.imageUrls?.[0] ? (
        <div className="thumb">
          <img
            src={assetUrl(product.imageUrls[0])}
            alt={product.name}
          />
        </div>
      ) : (
        <ProductThumb product={product} />
      )}

      <div className="card-body">
        <h3 className="card-name">{product.name}</h3>

        <p className="muted card-cat">
          {product.category || 'Glasses'}
        </p>

        <div
          className="card-colors"
          aria-label={`${shown.length} colours available`}
        >
          {shown.map(color => (
            <span
              key={color}
              className="dot"
              style={{ background: color }}
              title={colorName(color)}
            />
          ))}

          {extra > 0 && (
            <span className="muted small">+{extra}</span>
          )}
        </div>

        <p className="card-price">
          {money(product.price)}
        </p>

        <div className="card-actions">
          <Link
            className="btn btn-outline btn-sm card-cta"
            to={`/product/${product.id}`}
          >
            View details
            <span className="sr-only">: {product.name}</span>
          </Link>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={busy}
            onClick={favourite}
            aria-label={
              isFavourite
                ? `Remove ${product.name} from favourites`
                : `Add ${product.name} to favourites`
            }
            aria-pressed={isFavourite}
            style={{
              position: 'relative',
              zIndex: 2,
              minWidth: '40px'
            }}
          >
            {busy ? '…' : isFavourite ? '♥' : '♡'}
          </button>
        </div>
      </div>
    </article>
  );
}
