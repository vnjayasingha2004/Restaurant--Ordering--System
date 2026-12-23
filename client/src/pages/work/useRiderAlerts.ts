// Ownership: Member 1 (project owner) — UI/UX.
//
// Tells the rider about a new order: two short tones, a buzz, and a system
// notification where the browser allows it. Browsers only play sound after a
// tap, so the rider turns alerts on once at the start of a shift.
import { useCallback, useEffect, useRef, useState } from "react";

import type { StaffOrder } from "../../types/order";

function playTones(audio: AudioContext) {
  [0, 0.28].forEach((delay, index) => {
    const start = audio.currentTime + delay;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = index === 0 ? 740 : 988;
    volume.gain.setValueAtTime(0.0001, start);
    volume.gain.exponentialRampToValueAtTime(0.5, start + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 0.25);
  });
}

function notify(order: StaffOrder) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try {
    new Notification("An order is ready to deliver", {
      body: `#${order.orderNumber.slice(-4)} to ${order.deliveryAddress?.city ?? "the customer"}`,
      tag: order._id,
    });
  } catch {
    // Chrome on Android doesn't allow this from a page. The sound and buzz still work.
  }
}

export function useRiderAlerts(waiting: StaffOrder[], loading: boolean) {
  const [on, setOn] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const known = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (loading) return;
    const before = known.current;
    known.current = new Set(waiting.map((order) => order._id));
    if (!before || !on) return;
    const fresh = waiting.filter((order) => !before.has(order._id));
    if (fresh.length === 0) return;
    if (audio.current) playTones(audio.current);
    navigator.vibrate?.([200, 100, 200]);
    fresh.forEach(notify);
  }, [waiting, loading, on]);

  // Phones stop a page once the screen sleeps, so keep it awake while alerts are on.
  useEffect(() => {
    if (!on) return;
    let lock: WakeLockSentinel | null = null;
    let ended = false;
    const stayAwake = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock
        ?.request("screen")
        .then((granted) => {
          if (ended) void granted.release();
          else lock = granted;
        })
        .catch(() => undefined);
    };
    stayAwake();
    document.addEventListener("visibilitychange", stayAwake);
    return () => {
      ended = true;
      document.removeEventListener("visibilitychange", stayAwake);
      lock?.release().catch(() => undefined);
    };
  }, [on]);

  useEffect(
    () => () => {
      void audio.current?.close();
      audio.current = null;
    },
    [],
  );

  const turnOn = useCallback(() => {
    audio.current ??= new AudioContext();
    void audio.current.resume();
    playTones(audio.current);
    if ("Notification" in window && Notification.permission === "default") void Notification.requestPermission();
    setOn(true);
  }, []);

  const turnOff = useCallback(() => setOn(false), []);

  return { on, turnOn, turnOff };
}
