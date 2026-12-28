import { useLayoutEffect, useRef, useState } from "react";

/** Slides to whichever sibling carries data-active. The parent must be positioned. */
export function Indicator({ className }: { className: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState("");

  useLayoutEffect(() => {
    const parent = ref.current?.parentElement;
    if (!parent) return;
    const measure = () => {
      const a = parent.querySelector<HTMLElement>(":scope > [data-active]");
      setBox(a ? [a.offsetLeft, a.offsetTop, a.offsetWidth, a.offsetHeight].join() : "");
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    return () => observer.disconnect();
  });

  // Hidden until measured, so the first paint has nothing to animate from.
  const [x, y, width, height] = box.split(",").map(Number);
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={`indicator pointer-events-none absolute left-0 top-0 ${className}`}
      style={box ? { translate: `${x}px ${y}px`, width, height } : { display: "none" }}
    />
  );
}
