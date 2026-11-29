"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

import { ClockZeroLogo } from "./ClockZeroLogo";

const LINKS = [
  { href: "/#github-repo", label: "Scan a repo" },
  { href: "/#how", label: "How it works" },
  { href: "/#drills", label: "Drills" },
  { href: "/about", label: "About" },
] as const;

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-50 transition-[background,border-color] duration-200",
        scrolled
          ? "border-b border-[#161C28] bg-[rgba(6,8,13,.88)] backdrop-blur-md"
          : "border-b border-transparent bg-transparent",
      )}
    >
      <div className="cz-container flex flex-wrap items-center justify-between gap-4 py-5">
        <Link href="/" className="flex items-center gap-3 text-cz-text">
          <ClockZeroLogo />
          <span className="font-display text-xl font-bold tracking-tight">
            ClockZero
          </span>
        </Link>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-6 text-sm">
          {LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-cz-secondary hover:text-white"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}