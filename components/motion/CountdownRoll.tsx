"use client";

import { gsap } from "gsap";
import { useEffect, useRef, useState } from "react";

import { useMotionSafe } from "./useMotionSafe";

type Props = {
  targetIso: string;
  igniteKey?: string | null;
};

export function CountdownRoll({ targetIso, igniteKey }: Props) {
  const reduceMotion = useMotionSafe();
  const [rollText, setRollText] = useState<string | null>(null);
  const [rolling, setRolling] = useState(false);
  const obj = useRef({ h: 0, m: 0 });
  const rolledFor = useRef<string | null>(null);

  useEffect(() => {
    if (!igniteKey || reduceMotion || rolledFor.current === igniteKey) return;
    rolledFor.current = igniteKey;
    const { h, m } = parseCountdown(targetIso);
    obj.current = { h: 0, m: 0 };
    setRolling(true);
    const tween = gsap.to(obj.current, {
      h,
      m,
      duration: 0.7,
      ease: "power2.out",
      onUpdate: () => {
        setRollText(
          `${Math.round(obj.current.h)}h ${Math.round(obj.current.m)}m remaining`,
        );
      },
      onComplete: () => {
        setRolling(false);
        setRollText(null);
      },
    });
    return () => {
      tween.kill();
    };
  }, [igniteKey, reduceMotion, targetIso]);

  const text =
    rolling && rollText ? rollText : countdownLabel(targetIso);

  return <span className="mt-1 block text-slate-400">{text}</span>;
}

function parseCountdown(targetIso: string) {
  const ms = new Date(targetIso).getTime() - Date.now();
  if (ms <= 0) return { h: 0, m: 0 };
  return {
    h: Math.floor(ms / 3_600_000),
    m: Math.floor((ms % 3_600_000) / 60_000),
  };
}

function countdownLabel(targetIso: string) {
  const ms = new Date(targetIso).getTime() - Date.now();
  if (ms <= 0) return "Due now or overdue";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return `${h}h ${m}m remaining`;
}