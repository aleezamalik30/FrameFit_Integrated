
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react';

import { useAuth } from './AuthContext.jsx';

const CartContext = createContext(null);

const GUEST_KEY = 'framefit:cart:guest';

function getCartKey(user) {
  const userId = user?._id || user?.id;

  if (userId) {
    return `framefit:cart:user:${userId}`;
  }

  return GUEST_KEY;
}

function readCart(key) {
  try {
    const savedCart = localStorage.getItem(key);

    if (!savedCart) {
      return [];
    }

    const parsedCart = JSON.parse(savedCart);

    return Array.isArray(parsedCart) ? parsedCart : [];
  } catch (error) {
    console.error('Could not read cart:', error);
    return [];
  }
}

export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth();

  const cartKey = getCartKey(user);

  const [items, setItems] = useState([]);
  const [loadedKey, setLoadedKey] = useState(null);

  // Load the cart belonging to the currently logged-in account.
  useEffect(() => {
    if (authLoading) {
      return;
    }

    const savedItems = readCart(cartKey);

    setItems(savedItems);
    setLoadedKey(cartKey);
  }, [cartKey, authLoading]);

  // Save only after the correct account's cart has loaded.
  useEffect(() => {
    if (authLoading || loadedKey !== cartKey) {
      return;
    }

    try {
      localStorage.setItem(cartKey, JSON.stringify(items));
    } catch (error) {
      console.error('Could not save cart:', error);
    }
  }, [items, cartKey, loadedKey, authLoading]);

  const add = (frame, quantity = 1) => {
    if (!frame?._id) {
      return;
    }

    setItems(oldItems => {
      const existingItem = oldItems.find(
        item => item.id === frame._id
      );

      if (existingItem) {
        return oldItems.map(item =>
          item.id === frame._id
            ? {
                ...item,
                quantity: Math.min(20, item.quantity + quantity)
              }
            : item
        );
      }

      return [
        ...oldItems,
        {
          id: frame._id,
          name: frame.name,
          price: Number(frame.price) || 0,
          imageUrls: frame.imageUrls || [],
          type: frame.type || 'Glasses',
          quantity: Math.max(1, Math.min(20, Number(quantity) || 1))
        }
      ];
    });
  };

  const remove = id => {
    setItems(oldItems =>
      oldItems.filter(item => item.id !== id)
    );
  };

  const setQuantity = (id, quantity) => {
    setItems(oldItems =>
      oldItems.map(item =>
        item.id === id
          ? {
              ...item,
              quantity: Math.max(
                1,
                Math.min(20, Number(quantity) || 1)
              )
            }
          : item
      )
    );
  };

  const clear = () => {
    setItems([]);
  };

  const count = items.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  const total = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const value = useMemo(
    () => ({
      items,
      add,
      remove,
      setQuantity,
      clear,
      count,
      total
    }),
    [items, count, total]
  );

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error(
      'useCart must be used inside CartProvider'
    );
  }

  return context;
}
