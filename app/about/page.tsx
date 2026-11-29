import type { Metadata } from "next";

import { AboutContent } from "@/components/about/AboutContent";

export const metadata: Metadata = {
  title: "ClockZero — About",
  description: "How ClockZero agents gather evidence for CRA reporting.",
};

export default function AboutPage() {
  return <AboutContent />;
}