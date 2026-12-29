// Ownership: Member 1 (project owner) — UI/UX.
//
// App root: smooth scrolling + router. Only the home page is in the first
// download; every other page loads when someone opens it. Page changes are covered by the
// curtain in RootLayout (RouteCurtain), not by view transitions. The menu loader returns its promise
// un-awaited, so the page (and its waiting state) appears at once.
import { createBrowserRouter, RouterProvider, type RouteObject } from "react-router-dom";

import { RootLayout } from "./components/layout/RootLayout";
import { ErrorPage } from "./pages/ErrorPage";
import { HomePage } from "./pages/HomePage";
import { menuLoader } from "./pages/menu/menuLoader";
import { NotFoundPage } from "./pages/NotFoundPage";
import { WorkLayout } from "./pages/work/WorkLayout";
import { CartProvider } from "./providers/CartProvider";
import { SmoothScroll } from "./providers/SmoothScroll";

const trackingPage = () => import("./pages/OrderTrackingPage").then((page) => ({ Component: page.OrderTrackingPage }));

const PAGES: RouteObject[] = [
  { index: true, element: <HomePage /> },
  {
    path: "menu",
    loader: menuLoader,
    lazy: () => import("./pages/MenuPage").then((page) => ({ Component: page.MenuPage })),
  },
  { path: "reserve", lazy: () => import("./pages/ReservePage").then((page) => ({ Component: page.ReservePage })) },
  { path: "checkout", lazy: () => import("./pages/CheckoutPage").then((page) => ({ Component: page.CheckoutPage })) },
  { path: "track", lazy: trackingPage },
  { path: "track/:orderNumber", lazy: trackingPage },
  { path: "about", lazy: () => import("./pages/AboutPage").then((page) => ({ Component: page.AboutPage })) },
  { path: "cellar", lazy: () => import("./pages/CellarPage").then((page) => ({ Component: page.CellarPage })) },
  { path: "bookings", lazy: () => import("./pages/MyBookingsPage").then((page) => ({ Component: page.MyBookingsPage })) },
  { path: "privacy", lazy: () => import("./pages/PrivacyPage").then((page) => ({ Component: page.PrivacyPage })) },
  { path: "sign-in", lazy: () => import("./pages/SignInPage").then((page) => ({ Component: page.SignInPage })) },
  { path: "*", element: <NotFoundPage /> },
];

const TEAM_PAGES: RouteObject[] = [
  { path: "staff", lazy: () => import("./pages/work/StaffPage").then((page) => ({ Component: page.StaffPage })) },
  {
    path: "staff/bookings",
    lazy: () => import("./pages/work/BookingsPage").then((page) => ({ Component: page.BookingsPage })),
  },
  { path: "admin", lazy: () => import("./pages/work/AdminPage").then((page) => ({ Component: page.AdminPage })) },
  {
    path: "rider/sign-in",
    lazy: () => import("./pages/work/RiderSignInPage").then((page) => ({ Component: page.RiderSignInPage })),
  },
  { path: "rider", lazy: () => import("./pages/work/RiderPage").then((page) => ({ Component: page.RiderPage })) },
];

const router = createBrowserRouter([
  {
    path: "/",
    element: <RootLayout />,
    errorElement: <ErrorPage />,
    // A page that fails keeps the header and footer around it.
    children: [{ errorElement: <ErrorPage />, children: PAGES }],
  },
  {
    element: <WorkLayout />,
    errorElement: <ErrorPage />,
    children: [{ errorElement: <ErrorPage />, children: TEAM_PAGES }],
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
