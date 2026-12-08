// Ownership: Member 1 (project owner) — UI/UX.
//
// App root: smooth scrolling + router. RouterProvider's useTransitions wraps
// navigations in startTransition, which lets the <ViewTransition> in
// RootLayout animate page changes.
import { createBrowserRouter, RouterProvider } from "react-router-dom";

import { RootLayout } from "./components/layout/RootLayout";
import { AboutPage } from "./pages/AboutPage";
import { HomePage } from "./pages/HomePage";
import { MenuPage } from "./pages/MenuPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { OrderTrackingPage } from "./pages/OrderTrackingPage";
import { ReservePage } from "./pages/ReservePage";
import { SmoothScroll } from "./providers/SmoothScroll";

const router = createBrowserRouter([
  {
    path: "/",
    element: <RootLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "menu", element: <MenuPage /> },
      { path: "reserve", element: <ReservePage /> },
      { path: "track", element: <OrderTrackingPage /> },
      { path: "track/:orderId", element: <OrderTrackingPage /> },
      { path: "about", element: <AboutPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);

export default function App() {
  return (
    <SmoothScroll>
      <RouterProvider router={router} useTransitions />
    </SmoothScroll>
  );
}
