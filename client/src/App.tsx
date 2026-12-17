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
import { ReservePage } from "./pages/ReservePage";
import { SignInPage } from "./pages/SignInPage";
import { WorkLayout } from "./pages/work/WorkLayout";
import { CartProvider } from "./providers/CartProvider";
import { SmoothScroll } from "./providers/SmoothScroll";

const trackingPage = () => import("./pages/OrderTrackingPage").then((page) => ({ Component: page.OrderTrackingPage }));

const router = createBrowserRouter([
  {
    path: "/",
    element: <RootLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "menu", element: <MenuPage />, loader: menuLoader },
      { path: "reserve", element: <ReservePage /> },
      { path: "checkout", lazy: () => import("./pages/CheckoutPage").then((page) => ({ Component: page.CheckoutPage })) },
      { path: "track", lazy: trackingPage },
      { path: "track/:orderNumber", lazy: trackingPage },
      { path: "about", element: <AboutPage /> },
      { path: "sign-in", element: <SignInPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
  {
    element: <WorkLayout />,
    children: [
      { path: "staff", lazy: () => import("./pages/work/StaffPage").then((page) => ({ Component: page.StaffPage })) },
      { path: "rider", lazy: () => import("./pages/work/RiderPage").then((page) => ({ Component: page.RiderPage })) },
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
