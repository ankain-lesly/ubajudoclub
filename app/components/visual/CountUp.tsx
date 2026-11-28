import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "framer-motion";

interface CountUpProps {
  value: number;
  duration?: number;
}

/** Counts a figure up once it scrolls into view. Falls back to the final number. */
const CountUp = ({ value, duration = 1100 }: CountUpProps) => {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px" });
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(value);
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (!inView) return;
    if (reduceMotion || hasAnimated.current) {
      setShown(value);
      return;
    }

    hasAnimated.current = true;
    let frame = 0;
    const started = performance.now();
    const step = (now: number) => {
      const progress = Math.min((now - started) / duration, 1);
      setShown(Math.round(value * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [inView, value, duration, reduceMotion]);

  return (
    <span ref={ref} className="tabular-nums">
      {shown}
    </span>
  );
};

export default CountUp;
