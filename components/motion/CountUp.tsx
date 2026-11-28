"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";

import { useMotionSafe } from "./useMotionSafe";

type Props = {
  value: number;
  decimals?: number;
  prefix?: string;
  className?: string;
};

export function CountUp({
  value,
  decimals = 4,
  prefix = "",
  className,
}: Props) {
  const reduceMotion = useMotionSafe();
  const obj = useRef({ val: 0 });
  const [animated, setAnimated] = useState(0);
  const shown = reduceMotion ? value : animated;

  useEffect(() => {
    if (reduceMotion) {
      obj.current.val = value;
      return;
    }
    const tween = gsap.to(obj.current, {
      val: value,
      duration: 0.6,
      ease: "power2.out",
      onUpdate: () => setAnimated(obj.current.val),
    });
    return () => {
      tween.kill();
    };
  }, [value, reduceMotion]);

  return (
    <span className={className}>
      {prefix}
      {shown.toFixed(decimals)}
    </span>
  );
}