import { useEffect, useRef, useState } from "react";
import type { Update } from "./useAppStore.ts";
import type { Mainline } from "./domain.ts";

export function useAchievementOrder(order: Mainline[], update: Update) {
  const list = useRef<HTMLDivElement>(null);
  const [warning, setWarning] = useState("");

  function move(from: number, to: number) {
    if (from === to || to < 0 || to >= order.length) return;
    const next = order.slice();
    next.splice(to, 0, ...next.splice(from, 1));
    void update(p => ({ ...p, lines: { ...p.lines!, order: [...next, ...p.lines!.order.filter(m=>!next.includes(m))] } }))
      .then(result => setWarning(result ? "" : "未能保存排序，请重试。"));
  }

  useEffect(() => {
    const root = list.current!;
    let stop: (() => void) | undefined;
    function start(event: MouseEvent | TouchEvent) {
      if ("button" in event && event.button !== 0) return;
      stop?.();
      if ("touches" in event && event.touches.length !== 1) return;
      const card = (event.target as Element).closest<HTMLElement>(".achievement-line");
      if (!card) return;
      const first = "touches" in event ? event.touches[0] : event;
      const cards = Array.from(root.children) as HTMLElement[];
      if (cards.length < 2) return;
      const from = cards.indexOf(card);
      const bounds = cards.map(c => c.getBoundingClientRect());
      const startScroll = window.scrollY;
      const gap = bounds[1].top - bounds[0].bottom;
      const shift = bounds[from].height + gap;
      let y = first.clientY, to = from, frame = 0, active = false;
      const listeners = new AbortController();
      const options = { signal: listeners.signal, passive: false };

      function paint() {
        const delta = y - first.clientY + window.scrollY - startScroll;
        const pointer = first.clientY + delta;
        to = from;
        for (let i = 0; i < cards.length; i++) {
          const middle = bounds[i].top + bounds[i].height / 2;
          if (i < from && pointer < middle) to = Math.min(to, i);
          if (i > from && pointer > middle) to = Math.max(to, i);
        }
        cards.forEach((c, i) => {
          const offset = i === from ? delta : i >= to && i < from ? shift : i > from && i <= to ? -shift : 0;
          c.style.transform = `translateY(${offset}px)`;
        });
      }
      function scroll() {
        const speed = y < 60 ? -7 : y > window.innerHeight - 110 ? 7 : 0;
        if (speed && Math.abs(y - first.clientY) > 5) {
          window.scrollBy(0, speed);
          paint();
        }
        frame = requestAnimationFrame(scroll);
      }
      const timer = window.setTimeout(() => {
        active = true;
        root.classList.add("reordering");
        card.classList.add("lifted");
        paint();
        scroll();
      }, 380);

      function drag(e: MouseEvent | TouchEvent) {
        const point = "touches" in e ? e.touches[0] : e;
        if (!active) {
          if (Math.hypot(point.clientX - first.clientX, point.clientY - first.clientY) > 8) stop?.();
          return;
        }
        if (e.cancelable) e.preventDefault();
        y = point.clientY;
        paint();
      }
      stop = () => {
        clearTimeout(timer);
        cancelAnimationFrame(frame);
        listeners.abort();
        root.classList.remove("reordering");
        card.classList.remove("lifted");
        cards.forEach(c => c.style.removeProperty("transform"));
        stop = undefined;
      };
      const cancel = stop;
      const finish = () => {
        cancel();
        if (active) move(from, to);
      };
      if ("touches" in event) {
        window.addEventListener("touchmove", drag, options);
        window.addEventListener("touchend", finish, options);
        window.addEventListener("touchcancel", cancel, options);
      } else {
        window.addEventListener("mousemove", drag, options);
        window.addEventListener("mouseup", finish, options);
      }
      window.addEventListener("blur", cancel, options);
      window.addEventListener("keydown", e => { if (e.key === "Escape") cancel(); }, options);
    }
    root.addEventListener("touchstart", start, { passive: false });
    root.addEventListener("mousedown", start);
    return () => {
      stop?.();
      root.removeEventListener("touchstart", start);
      root.removeEventListener("mousedown", start);
    };
  }, [order]);

  return { order, list, move, warning };
}
