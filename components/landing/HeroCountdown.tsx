"use client";

import { useMotionSafe } from "@/components/motion/useMotionSafe";

/** Decorative hero ring (mockup-style), not tied to a live run. */
export function HeroCountdown() {
  const reduce = useMotionSafe();
  return (
    <div className="relative flex min-h-[540px] items-center justify-center">
      <svg
        width="520"
        height="520"
        viewBox="0 0 500 500"
        role="img"
        aria-label="24-hour countdown ring with six agents around it"
        className={`max-h-[520px] w-full max-w-[520px] overflow-visible${reduce ? " cz-no-motion" : ""}`}
      >

        <defs>
          <radialGradient id="hero-hHi" cx="30%" cy="22%" r="75%"><stop offset="0" stopColor="#fff" stopOpacity=".24"/><stop offset=".45" stopColor="#fff" stopOpacity=".05"/><stop offset="1" stopColor="#fff" stopOpacity="0"/></radialGradient>
          <radialGradient id="hero-hB" cx="50%" cy="62%" r="60%"><stop offset="0" stopColor="#7AA2FF" stopOpacity=".55"/><stop offset="1" stopColor="#7AA2FF" stopOpacity="0"/></radialGradient>
          <radialGradient id="hero-hR" cx="50%" cy="62%" r="60%"><stop offset="0" stopColor="#FF5C6C" stopOpacity=".55"/><stop offset="1" stopColor="#FF5C6C" stopOpacity="0"/></radialGradient>
        </defs>
        <circle cx="250" cy="250" r="200" fill="none" stroke="#151B27" strokeWidth="2"/>
        <circle cx="250" cy="250" r="166" fill="none" stroke="#1A2130" strokeWidth="14"/>
        <circle cx="250" cy="250" r="166" fill="none" stroke="#FF7A45" strokeWidth="14" strokeLinecap="round" strokeDasharray="1043" strokeDashoffset="42" transform="rotate(-90 250 250)"/>
        <circle cx="250" cy="84" r="6" fill="#FFD1BE"><animate attributeName="opacity" values="1;.4;1" dur="1.6s" repeatCount="indefinite"/></circle>
        <text x="250" y="230" textAnchor="middle" fill="#8C98AD" fontFamily="JetBrains Mono" fontSize="13" letterSpacing="2">EARLY WARNING DUE IN</text>
        <text x="250" y="284" textAnchor="middle" fill="#F3F6FB" fontFamily="Space Grotesk" fontWeight="600" fontSize="60" letterSpacing="-1">23:41:18</text>
        <text x="250" y="316" textAnchor="middle" fill="#FF9B73" fontFamily="JetBrains Mono" fontSize="13">nw-gateway@3.1 · reportable</text>

        <g>
          <g transform="translate(229 29) scale(.32)"><circle cx="66" cy="66" r="58" fill="none" stroke="#8DAEFF" strokeOpacity=".4" strokeWidth="2"/><g><animateTransform attributeName="transform" type="rotate" from="0 66 66" to="360 66 66" dur="12s" repeatCount="indefinite"/><circle cx="66" cy="8" r="7" fill="#8DAEFF"/><circle cx="15.8" cy="95" r="6" fill="#FF7A45"/></g></g>
          <circle cx="250" cy="50" r="13" fill="#0E131D"/><circle cx="250" cy="50" r="13" fill="url(#hB)"/><circle cx="250" cy="50" r="13" fill="url(#hHi)" stroke="#fff" strokeOpacity=".15"/>
          <g transform="translate(241 41) scale(.75)" fill="none" stroke="#C7D6FF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="5" cy="12" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M7 12h3c2 0 3-1 4-3l1.5-2.5M10 12c2 0 3 1 4 3l1.5 2.5"/></g>
          <text x="250" y="16" textAnchor="middle" fill="#8C98AD" fontFamily="Inter" fontSize="12">Coordinator</text>
        </g>
        <g>
          <g transform="translate(402 129) scale(.32)"><circle cx="66" cy="66" r="57" fill="none" stroke="#8DAEFF" strokeOpacity=".55" strokeWidth="8" strokeDasharray="1.6 13.3"/><g><animateTransform attributeName="transform" type="rotate" from="0 66 66" to="360 66 66" dur="4s" repeatCount="indefinite"/><path d="M66 6 A60 60 0 0 1 117.96 36" fill="none" stroke="#8DAEFF" strokeWidth="5" strokeLinecap="round"/></g></g>
          <circle cx="423" cy="150" r="13" fill="#0E131D"/><circle cx="423" cy="150" r="13" fill="url(#hB)"/><circle cx="423" cy="150" r="13" fill="url(#hHi)" stroke="#fff" strokeOpacity=".15"/>
          <g transform="translate(414 141) scale(.75)" fill="none" stroke="#C7D6FF" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12l5.5-5.5"/></g>
          <text x="452" y="140" fill="#8C98AD" fontFamily="Inter" fontSize="12">Intel</text>
        </g>
        <g>
          <g transform="translate(402 329) scale(.32)"><path d="M8 30V8h22M102 8h22v22M124 102v22h-22M30 124H8v-22" fill="none" stroke="#8DAEFF" strokeWidth="5" strokeLinecap="round"/></g>
          <circle cx="423" cy="350" r="13" fill="#0E131D"/><circle cx="423" cy="350" r="13" fill="url(#hB)"/><circle cx="423" cy="350" r="13" fill="url(#hHi)" stroke="#fff" strokeOpacity=".15"/>
          <g transform="translate(414 341) scale(.75)" fill="none" stroke="#C7D6FF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 9l-3 3 3 3M14 9l3 3-3 3"/></g>
          <text x="452" y="366" fill="#8C98AD" fontFamily="Inter" fontSize="12">Investigator</text>
        </g>
        <g>
          <g transform="translate(229 429) scale(.32)"><circle cx="66" cy="66" r="57" fill="none" stroke="#6BE8B2" strokeOpacity=".7" strokeWidth="3"/><circle cx="66" cy="66" r="64" fill="none" stroke="#6BE8B2" strokeOpacity=".25" strokeWidth="2"/><circle cx="66" cy="9" r="7" fill="#0E131D" stroke="#6BE8B2" strokeWidth="3"/></g>
          <circle cx="250" cy="450" r="13" fill="#0E131D"/><circle cx="250" cy="450" r="13" fill="url(#hB)"/><circle cx="250" cy="450" r="13" fill="url(#hHi)" stroke="#fff" strokeOpacity=".15"/>
          <g transform="translate(241 441) scale(.75)" fill="none" stroke="#C7D6FF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l4 4 10-10"/></g>
          <text x="250" y="492" textAnchor="middle" fill="#8C98AD" fontFamily="Inter" fontSize="12">Verifier</text>
        </g>
        <g>
          <g transform="translate(56 329) scale(.32)" fill="none" stroke="#8DAEFF" strokeLinecap="round" strokeWidth="4"><path d="M108 108 A58 58 0 0 0 124 66" strokeOpacity=".95"/><path d="M114 116 A64 64 0 0 0 130 66" strokeOpacity=".6"/><path d="M120 124 A70 70 0 0 0 136 66" strokeOpacity=".3"/></g>
          <circle cx="77" cy="350" r="13" fill="#0E131D"/><circle cx="77" cy="350" r="13" fill="url(#hB)"/><circle cx="77" cy="350" r="13" fill="url(#hHi)" stroke="#fff" strokeOpacity=".15"/>
          <g transform="translate(68 341) scale(.75)" fill="none" stroke="#C7D6FF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></g>
          <text x="48" y="366" textAnchor="end" fill="#8C98AD" fontFamily="Inter" fontSize="12">Reporting</text>
        </g>
        <g>
          <g transform="translate(56 129) scale(.32)"><circle cx="66" cy="66" r="56" fill="none" stroke="#FF8A96" strokeOpacity=".7" strokeWidth="3"/><path d="M66 2v14M66 116v14M2 66h14M116 66h14" stroke="#FF8A96" strokeWidth="5" strokeLinecap="round"/></g>
          <circle cx="77" cy="150" r="13" fill="#0E131D"/><circle cx="77" cy="150" r="13" fill="url(#hR)"/><circle cx="77" cy="150" r="13" fill="url(#hHi)" stroke="#fff" strokeOpacity=".15"/>
          <g transform="translate(68 141) scale(.75)" fill="none" stroke="#FFC2C9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/></g>
          <text x="40" y="140" textAnchor="end" fill="#FF8A96" fontFamily="Inter" fontSize="12">Auditor</text>
        </g>
      
      </svg>
    </div>
  );
}
