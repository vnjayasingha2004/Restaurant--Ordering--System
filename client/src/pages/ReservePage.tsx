// Ownership: Member 1 (project owner) — UI/UX.
//
// Reserve a table: ask, walk in, choose, confirm.
//
//   outside   the booking questions, over the closed door (3D) or on the page
//   walking   the door opens and the camera walks in (Skip is always there)
//   room      free tables are candlelit; hover / focus shows a table's label
//   seat      sitting at the chosen table, the confirm panel beside you
//   booked    only after the server says so; the table's candle burns brighter
//   leaving   "Back to home" walks you out of the door
//
// The 3D room is a lazy chunk. Without WebGL, with reduced motion, on a
// low-end device, or when the diner asks, the same flow runs on a 2D floor
// plan. The booking itself never depends on the 3D scene.
//
// The request (date, time, guests, duration, chosen table) lives in the URL,
// so refreshing, going back, and the sign-in round trip all return here.
// A bottle chosen on the cellar page rides along as ?bottle=<id> and is sent
// with the booking.
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { CloseIcon } from "../components/ui/icons";
import { BRAND } from "../config/brand";
import { bottleById, bottleLabel } from "../data/cellar";
import { matchesMedia, MEDIA } from "../lib/media";
import { signInHref, useSession } from "../services/session";
import { createReservation, getAvailability, type Availability } from "../services/reservationService";
import type { ApiFailure } from "../services/api";
import type { BookingRequest } from "../types/reservation";
import { BookingForm } from "./reserve/BookingForm";
import { defaultRequest, requestFromSearch, searchFromRequest, STACKED, startTimeOf, summaryOf } from "./reserve/booking";
import { ConfirmPanel, type ConfirmStatus } from "./reserve/ConfirmPanel";
import { FloorPlan } from "./reserve/FloorPlan";
import { RoomBoundary } from "./reserve/RoomBoundary";
import { tableByNumber } from "./reserve/roomLayout";
import { TableList } from "./reserve/TableList";
import { useTableAvailabilityUpdates } from "./reserve/useTableAvailabilityUpdates";
import type { WalkPhase } from "./reserve/WalkIn";
import { loadWalkIn, preferredView, reasonFor2D, rememberView, type ViewMode } from "./reserve/walkInSupport";
import "./reserve/Reserve.css";

const WalkIn = lazy(() => loadWalkIn().then((module) => ({ default: module.WalkIn })));

type Answer =
  | { question: string; status: "ready"; data: Availability }
  | { question: string; status: "failed"; failure: ApiFailure };

const WHY_2D: Record<NonNullable<ReturnType<typeof reasonFor2D>>, string> = {
  "no-webgl": "This browser can't show the 3D room, so here is the floor plan.",
  "reduced-motion": "You've asked your device for less motion, so here is the floor plan instead of the walk-in.",
  "low-end": "To keep things quick on this device, here is the floor plan.",
};

export function ReservePage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const request = useMemo(() => requestFromSearch(params), [params]);
  const [view, setView] = useState<ViewMode>(preferredView);
  const [asking, setAsking] = useState(request === null);
  /** The table whose panel is folded down; choosing another opens it again. */
  const [foldedAt, setFoldedAt] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(params.get("table"));
  const [focused, setFocused] = useState<string | null>(null);
  const [modelReady, setModelReady] = useState(false);
  const [arrived, setArrived] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [skip, setSkip] = useState(0);
  const [confirm, setConfirm] = useState<ConfirmStatus>({ kind: "idle" });
  const [struggling, setStruggling] = useState(false);
  const [roomFailed, setRoomFailed] = useState(false);
  const leftTable = useRef<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const is3D = view === "3d";
  const session = useSession();
  const bottle = bottleById(params.get("bottle"));

  const searchWithBottle = (next: BookingRequest, table?: string) => {
    const search = searchFromRequest(next, table);
    if (bottle) search.set("bottle", bottle.id);
    return search;
  };

  // ---------------------------------------------------------- Availability
  // Each answer is kept with the question it answers, so a new question shows
  // as loading while the room keeps the last answer on screen.
  const question = request ? `${searchFromRequest(request)}#${refresh}` : null;
  const [answer, setAnswer] = useState<Answer | null>(null);
  useEffect(() => {
    if (!request || !question) return;
    const controller = new AbortController();
    getAvailability(request, controller.signal)
      .then((data) => setAnswer({ question, status: "ready", data }))
      .catch((failure: ApiFailure) => {
        if (!controller.signal.aborted) setAnswer({ question, status: "failed", failure });
      });
    return () => controller.abort();
    // `question` already encodes the request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question]);

  const refetch = useCallback(() => setRefresh((n) => n + 1), []);
  useTableAvailabilityUpdates(request, refetch);

  const loading = question !== null && answer?.question !== question;
  const lastReady = answer?.status === "ready" ? answer.data : null;
  const free = useMemo(() => (lastReady ? new Map(lastReady.tables.map((t) => [t.tableNumber, t])) : null), [lastReady]);
  const failure = !loading && answer?.status === "failed" ? answer.failure : null;

  // ---------------------------------------------------------- Phase
  // Derived, never stored: what is true decides where you are.
  const booked = confirm.kind === "booked";
  // A chosen table that isn't free any more no longer counts.
  const seatedAt = selected && (booked || free?.has(selected)) ? selected : null;
  const knowsTables = free !== null && (arrived || !loading);
  const canGoIn = request !== null && knowsTables && !(asking && !arrived) && (!is3D || modelReady);
  const phase: WalkPhase = leaving
    ? "leaving"
    : booked
      ? "booked"
      : !canGoIn
        ? "outside"
        : is3D && !arrived
          ? "walking"
          : seatedAt
            ? "seat"
            : "room";

  // The 3D room fills the window: keep it lined up with the top at every step.
  useEffect(() => {
    if (is3D) window.scrollTo(0, 0);
  }, [is3D, phase]);

  // The dark room and the light plan swap places without a page change: tell the header to look again.
  useEffect(() => {
    const frame = requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
    return () => cancelAnimationFrame(frame);
  }, [is3D]);

  const onArrived = useCallback(() => setArrived(true), []);

  // ---------------------------------------------------------- Actions
  const writeUrl = (next: BookingRequest, table: string | null) => {
    setParams(searchWithBottle(next, table ?? undefined), { replace: true, preventScrollReset: true });
  };

  const submitRequest = (next: BookingRequest) => {
    setAsking(false);
    setSelected(null);
    setConfirm({ kind: "idle" });
    writeUrl(next, null);
  };

  const choose = (tableNumber: string) => {
    if (!free?.has(tableNumber)) return;
    setSelected(tableNumber);
    setConfirm({ kind: "idle" });
    if (request) writeUrl(request, tableNumber);
  };

  const standUp = () => {
    leftTable.current = seatedAt;
    setSelected(null);
    setConfirm({ kind: "idle" });
    if (request) writeUrl(request, null);
  };

  const confirmBooking = async (notes: string) => {
    const table = seatedAt ? free?.get(seatedAt) : undefined;
    if (!request || !table) return;
    setConfirm({ kind: "sending" });
    const result = await createReservation({
      tableId: table._id,
      startTime: startTimeOf(request),
      durationMinutes: request.durationMinutes,
      guestCount: request.guestCount,
      ...(notes ? { notes } : {}),
      ...(bottle ? { cellarPick: bottleLabel(bottle) } : {}),
    });
    if (result.ok) {
      setConfirm({ kind: "booked", reservation: result.reservation });
    } else {
      setConfirm({ kind: "failed", failure: result.failure });
      // Someone else may have taken it: look at the room again.
      if (result.failure.kind === "rejected") refetch();
    }
  };

  const removeBottle = () => {
    const next = new URLSearchParams(params);
    next.delete("bottle");
    setParams(next, { replace: true, preventScrollReset: true });
  };

  const goHome = () => {
    if (is3D) setLeaving(true);
    else navigate("/");
  };

  const switchView = (mode: ViewMode) => {
    rememberView(mode);
    setView(mode);
    setStruggling(false);
    setRoomFailed(false);
    // The 3D room starts at the door again.
    setArrived(false);
    setModelReady(false);
  };

  // Back to choosing: return to the table you left. On phones the plan is above the panel, so scroll up to it.
  useEffect(() => {
    const table = leftTable.current;
    if (seatedAt || !table) return;
    leftTable.current = null;
    document.querySelector<HTMLElement>(`.reserve [data-table="${table}"]`)?.focus({ preventScroll: true });
    if (is3D || !matchesMedia(STACKED)) return;
    document
      .querySelector(".reserve .plan-wrap")
      ?.scrollIntoView({ block: "start", behavior: matchesMedia(MEDIA.reducedMotion) ? "auto" : "smooth" });
  }, [seatedAt, is3D]);

  // Escape stands you up from the table.
  useEffect(() => {
    if (phase !== "seat") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !asking) standUp();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // ---------------------------------------------------------- Render
  const chosen = seatedAt ? tableByNumber(seatedAt) : undefined;
  const panelFolded = foldedAt !== null && foldedAt === seatedAt;
  const inside = phase === "room" || phase === "seat" || phase === "booked";
  const freeCount = free?.size ?? 0;
  const returnPath = request ? `/reserve?${searchWithBottle(request, seatedAt ?? undefined)}` : "/reserve";
  const reason = reasonFor2D();
  const formTitle = asking && request ? "Change your booking" : "A table with a view";
  const signedOut = session.status === "signed-out";

  const ask = (
    <div className="reserve__ask" data-surface="dark" data-mode={view}>
      <h1 className="reserve__title">{formTitle}</h1>
      <p className="reserve__lead">
        {is3D
          ? "Pick a date, a time and how many of you are coming. Then walk into the room and choose your table."
          : "Pick a date, a time and how many of you are coming. Then choose a table on the plan."}
      </p>
      {bottle && (
        <div className="reserve__bottle">
          <p className="label">Waiting at your table</p>
          <span className="bottle-chip">
            <span className="bottle-chip__name">{bottleLabel(bottle)}</span>
            <button
              type="button"
              className="bottle-chip__remove"
              aria-label={`Remove ${bottleLabel(bottle)}`}
              title="Remove"
              onClick={removeBottle}
            >
              <CloseIcon width={14} height={14} />
            </button>
          </span>
        </div>
      )}
      {signedOut && (
        <p className="reserve__note">You can look around now. To confirm a booking you'll need to sign in.</p>
      )}
      <BookingForm
        key={request ? summaryOf(request) : "new"}
        initial={request ?? defaultRequest()}
        submitLabel={inside ? "Show free tables" : is3D ? "Walk in" : "Show free tables"}
        onSubmit={submitRequest}
        onCancel={request ? () => setAsking(false) : undefined}
      />
    </div>
  );

  const status = (
    <>
      {failure && (
        <div className="reserve__notice" role="alert">
          <p>
            {failure.kind === "unreachable"
              ? "We couldn't reach the booking system just now."
              : `We couldn't load the tables: ${failure.message}.`}
          </p>
          <button type="button" className="button" onClick={refetch}>
            Try again
          </button>
        </div>
      )}
      {lastReady?.source === "demo" && (
        <p className="reserve__demo label">Demo tables: the booking server isn't running</p>
      )}
    </>
  );

  const bar = request && inside && !asking && (
    <div className="reserve__bar">
      <p className="reserve__summary numerals">{summaryOf(request)}</p>
      <button type="button" className="reserve__link link-draw" onClick={() => setAsking(true)}>
        Change
      </button>
      <button type="button" className="reserve__link link-draw" onClick={() => switchView(is3D ? "plan" : "3d")}>
        {is3D ? "Switch to simple view" : "See the room in 3D"}
      </button>
    </div>
  );

  const hint = phase === "room" && free && !asking && (
    <p className="reserve__hint" role="status">
      {freeCount === 0
        ? `Every table is taken at that time for ${request?.guestCount ?? ""}. Try another time.`
        : `${freeCount} of 9 tables are free. ${is3D ? `Choose one with its candle lit. ${matchesMedia(MEDIA.finePointer) ? "Click and hold" : "Drag"} to look around.` : "Choose one on the plan."}`}
    </p>
  );

  const panel = chosen && request && (phase === "seat" || phase === "booked") && !asking && (
    <ConfirmPanel
      request={request}
      table={chosen}
      status={confirm}
      signInHref={signInHref(returnPath)}
      bottle={bottle ? bottleLabel(bottle) : undefined}
      onRemoveBottle={removeBottle}
      onConfirm={confirmBooking}
      onBack={standUp}
      onChange={() => setAsking(true)}
      onHome={goHome}
      collapsed={is3D && panelFolded}
      onToggle={is3D ? () => setFoldedAt(panelFolded ? null : seatedAt) : undefined}
    />
  );

  if (is3D) {
    return (
      <section className="reserve reserve--3d" data-surface="dark" data-header="clear" data-phase={phase} aria-label="Reserve a table">
        <title>{`Reserve a table · ${BRAND.name}`}</title>
        <RoomBoundary
          onFail={() => {
            setView("plan");
            setRoomFailed(true);
          }}
        >
          <Suspense fallback={<div className="walkin walkin--waiting" aria-hidden="true" />}>
            <WalkIn
              phase={phase}
              free={free}
              guestCount={request?.guestCount ?? 2}
              selected={seatedAt}
              panelFolded={panelFolded}
              focused={focused}
              skip={skip}
              onReady={() => setModelReady(true)}
              onArrived={onArrived}
              onLeft={() => navigate("/")}
              onSelect={choose}
              onStruggling={() => setStruggling(true)}
            />
          </Suspense>
        </RoomBoundary>

        {asking && ask}
        {phase === "outside" && !asking && request && (
          <p className="reserve__waiting label" role="status">
            {loading ? "Checking the tables…" : modelReady ? "" : "Setting the tables…"}
          </p>
        )}
        {status}
        {bar}
        {hint}
        {phase === "walking" && (
          <button type="button" className="reserve__skip button button--ghost" onClick={() => setSkip((n) => n + 1)}>
            Skip
          </button>
        )}
        {inside && free && !asking && (
          <TableList free={free} guestCount={request?.guestCount ?? 2} selected={seatedAt} mirrorsScene onFocusTable={setFocused} onSelect={choose} />
        )}
        {panel}
        {struggling && (
          <div className="reserve__struggle" role="status">
            <p>The room is slow on this device.</p>
            <button type="button" className="button" onClick={() => switchView("plan")}>
              Switch to simple view
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="reserve reserve--plan" data-surface="light" data-phase={phase} aria-label="Reserve a table">
      <title>{`Reserve a table · ${BRAND.name}`}</title>
      <div className="container reserve__plan-inner">
        {roomFailed ? (
          <p className="reserve__why" role="status">
            The 3D room didn't load, so here is the floor plan.
          </p>
        ) : (
          reason && <p className="reserve__why">{WHY_2D[reason]}</p>
        )}
        {asking && ask}
        {status}
        {bar}
        {hint}
        {free && request && !asking && (
          <div className="reserve__layout">
            <div className="reserve__room">
              <FloorPlan free={free} guestCount={request.guestCount} selected={seatedAt} onSelect={choose} />
              <TableList free={free} guestCount={request.guestCount} selected={seatedAt} mirrorsScene={false} onSelect={choose} />
            </div>
            {panel}
          </div>
        )}
      </div>
    </section>
  );
}
