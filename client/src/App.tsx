// Ownership: Member 1 (project owner) — UI/UX.
//
// App root: smooth scrolling + router. Page changes are covered by the
// curtain in RootLayout (RouteCurtain), not by view transitions. The menu loader returns its promise
// un-awaited, so the page (and its waiting state) appears at once.
import { createBrowserRouter, RouterProvider } from "react-router-dom";

import { RootLayout } from "./components/layout/RootLayout";
import { AboutPage } from "./pages/AboutPage";
import { HomePage } from "./pages/HomePage";
import { menuLoader } from "./pages/menu/menuLoader";
import { MenuPage } from "./pages/MenuPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { OrderTrackingPage } from "./pages/OrderTrackingPage";
import { ReservePage } from "./pages/ReservePage";
import { SignInPage } from "./pages/SignInPage";
import { CartProvider } from "./providers/CartProvider";
import { SmoothScroll } from "./providers/SmoothScroll";

const router = createBrowserRouter([
  {
    path: "/",
    element: <RootLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "menu", element: <MenuPage />, loader: menuLoader },
      { path: "reserve", element: <ReservePage /> },
      { path: "track", element: <OrderTrackingPage /> },
      { path: "track/:orderId", element: <OrderTrackingPage /> },
      { path: "about", element: <AboutPage /> },
      { path: "sign-in", element: <SignInPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);

export default function App() {
  return (
    <SmoothScroll>
      <CartProvider>
        <RouterProvider router={router} />
      </CartProvider>
    </SmoothScroll>
  );
}
