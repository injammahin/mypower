import { StrictMode, Suspense, lazy, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, HashRouter, Route, Routes, useLocation, useNavigationType } from "react-router-dom";
import { Toaster, toast } from "sonner";
import "./index.css";
import { Layout } from "@/components/site/Layout";
import { Account, Login, Wishlist } from "@/pages/Account";
import Cart from "@/pages/Cart";
import Checkout from "@/pages/Checkout";
import Compare from "@/pages/Compare";
import Home from "@/pages/Home";
import { About, Branches, Brands, Contact, Credits, Faq, Policy } from "@/pages/Info";
import NotFound from "@/pages/NotFound";
import { OrderConfirmation, Track } from "@/pages/Order";
import ProductPage from "@/pages/Product";
import { Emi, Support } from "@/pages/Services";
import Shop from "@/pages/Shop";
import { captureCampaign } from "@/lib/analytics";
import { useStore } from "@/store";

const Admin = lazy(() => import("@/admin/Admin"));
const Router = __HASH_ROUTER__ ? HashRouter : BrowserRouter;

function ScrollToTop() {
  const { pathname } = useLocation();
  const type = useNavigationType();
  useEffect(() => {
    if (type !== "POP") window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, type]);
  return null;
}

/** The shop and the admin panel each remember their own light or dark setting. The admin panel is in English only. */
function Look() {
  const { lang, theme: shopTheme, adminTheme } = useStore();
  const admin = useLocation().pathname.startsWith("/admin");
  const theme = admin ? adminTheme : shopTheme;
  useEffect(() => {
    document.documentElement.lang = admin ? "en" : lang;
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [lang, theme, admin]);
  return (
    <Toaster
      position="top-center"
      richColors
      theme={theme}
      toastOptions={{ style: { fontFamily: "inherit", fontSize: "0.9rem", borderRadius: "1px" } }}
    />
  );
}

function App() {
  useEffect(() => {
    const full = () => toast.error("This browser's storage is full, so the last change will be lost when you close the tab. Use fewer or smaller photos.");
    window.addEventListener("mypower:storage-full", full);
    return () => window.removeEventListener("mypower:storage-full", full);
  }, []);
  return (
    <Router>
      <ScrollToTop />
      <Routes>
        <Route
          path="/admin/*"
          element={
            <Suspense fallback={null}>
              <Admin />
            </Suspense>
          }
        />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="shop" element={<Shop key="shop" />} />
          <Route path="offers" element={<Shop key="offers" offers />} />
          <Route path="category/:slug" element={<Shop key="category" />} />
          <Route path="product/:slug" element={<ProductPage />} />
          <Route path="brands" element={<Brands />} />
          <Route path="brand/:slug" element={<Shop key="brand" brandPage />} />
          <Route path="compare" element={<Compare />} />
          <Route path="cart" element={<Cart />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="order/:no" element={<OrderConfirmation />} />
          <Route path="track" element={<Track />} />
          <Route path="emi" element={<Emi />} />
          <Route path="support" element={<Support />} />
          <Route path="branches" element={<Branches />} />
          <Route path="about" element={<About />} />
          <Route path="contact" element={<Contact />} />
          <Route path="credits" element={<Credits />} />
          <Route path="faq" element={<Faq />} />
          <Route path="policy/:slug" element={<Policy />} />
          <Route path="login" element={<Login />} />
          <Route path="account" element={<Account />} />
          <Route path="wishlist" element={<Wishlist />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      <Look />
    </Router>
  );
}

captureCampaign();
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
