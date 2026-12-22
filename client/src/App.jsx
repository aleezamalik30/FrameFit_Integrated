import React from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./state/AuthContext.jsx";
import { CartProvider } from "./state/CartContext.jsx";
import { AccessibilityProvider } from "./state/AccessibilityContext.jsx";
import SiteLayout from "./components/layout/SiteLayout.jsx";
import HomePage from "./pages/HomePage.jsx";
import CatalogPage from "./pages/CatalogPage.jsx";
import ProductDetailPage from "./pages/ProductDetailPage.jsx";
import CustomizerPage from "./pages/CustomizerPage.jsx";
import TryOnPage from "./pages/TryOnPage.jsx";
import CartPage from "./pages/CartPage.jsx";
import FavouritesPage from "./pages/FavouritesPage.jsx";
import SavedPage from "./pages/SavedPage.jsx";
import SharedPage from "./pages/SharedPage.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import AdminPage from "./pages/AdminPage.jsx";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <AccessibilityProvider>
            <Routes>
              <Route element={<SiteLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/catalog" element={<CatalogPage />} />
                <Route path="/product/:id" element={<ProductDetailPage />} />
                <Route path="/customizer" element={<CustomizerPage />} />
                <Route path="/try-on" element={<TryOnPage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/favourites" element={<FavouritesPage />} />
                <Route path="/saved" element={<SavedPage />} />
                <Route path="/shared" element={<SharedPage />} />
                <Route path="/auth" element={<AuthPage />} />
                <Route path="/admin" element={<AdminPage />} />
              </Route>
            </Routes>
          </AccessibilityProvider>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}