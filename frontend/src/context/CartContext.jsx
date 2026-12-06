import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const [items, setItems] = useState([]);
  const [cartLoading, setCartLoading] = useState(false);
  const [toast, setToast] = useState('');

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  }

  const reloadCart = useCallback(async () => {
    if (!isAuthenticated || !user?.id) {
      setItems([]);
      return;
    }
    setCartLoading(true);
    try {
      const res = await api.getCart();
      setItems(Array.isArray(res.items) ? res.items : []);
    } catch {
      // Keep current state on transient failure
    } finally {
      setCartLoading(false);
    }
  }, [isAuthenticated, user?.id]);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated || !user?.id) {
      setItems([]);
      return;
    }
    reloadCart();
  }, [authLoading, isAuthenticated, user?.id, reloadCart]);

  async function addItem(product, condition = 'new', quantity = 1) {
    if (!isAuthenticated) {
      return false;
    }
    const cond = condition === 'old' ? 'old' : 'new';
    const qty = Math.max(1, Number(quantity) || 1);

    try {
      const res = await api.addCartItem({
        product_id: product.id,
        selected_condition: cond,
        quantity: qty,
      });
      setItems(Array.isArray(res.items) ? res.items : []);
      showToast(`Added "${product.name}" (${cond.toUpperCase()}) to Enquiry Cart`);
      return true;
    } catch (err) {
      showToast(err.message || 'Could not add item to cart');
      return false;
    }
  }

  async function updateQuantity(productId, condition, quantity) {
    if (!isAuthenticated) return;
    const qty = Math.max(1, Number(quantity) || 1);
    try {
      const res = await api.updateCartItem({
        product_id: productId,
        selected_condition: condition,
        quantity: qty,
      });
      setItems(Array.isArray(res.items) ? res.items : []);
    } catch (err) {
      showToast(err.message || 'Could not update quantity');
    }
  }

  async function updateCondition(productId, oldCondition, newCondition) {
    if (!isAuthenticated || oldCondition === newCondition) return;
    try {
      const res = await api.updateCartItem({
        product_id: productId,
        selected_condition: oldCondition,
        new_condition: newCondition,
      });
      setItems(Array.isArray(res.items) ? res.items : []);
    } catch (err) {
      showToast(err.message || 'Could not update condition');
    }
  }

  async function removeItem(productId, condition) {
    if (!isAuthenticated) return;
    try {
      const res = await api.removeCartItem(productId, condition);
      setItems(Array.isArray(res.items) ? res.items : []);
    } catch (err) {
      showToast(err.message || 'Could not remove item');
    }
  }

  async function clearCart(skipApi = false) {
    setItems([]);
    if (!skipApi && isAuthenticated) {
      try {
        await api.clearCart();
      } catch {
        // ignore clear error
      }
    }
  }

  const totalCount = items.reduce((sum, it) => sum + it.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        totalCount,
        cartLoading,
        toast,
        showToast,
        reloadCart,
        addItem,
        updateQuantity,
        updateCondition,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
