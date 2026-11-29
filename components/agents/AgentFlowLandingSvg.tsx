"use client";

import { useMotionSafe } from "@/components/motion/useMotionSafe";

export function AgentFlowLandingSvg() {
  const reduce = useMotionSafe();
  return (
    <svg
      viewBox="0 0 1216 460"
      role="img"
      aria-label="Animated agent workflow"
      className={`block h-auto w-full overflow-visible${reduce ? " cz-no-motion" : ""}`}
    >

        <defs>
          <radialGradient id="landing-oHi" cx="30%" cy="22%" r="75%"><stop offset="0" stopColor="#fff" stopOpacity=".24"/><stop offset=".45" stopColor="#fff" stopOpacity=".05"/><stop offset="1" stopColor="#fff" stopOpacity="0"/></radialGradient>
          <radialGradient id="landing-oB" cx="50%" cy="62%" r="60%"><stop offset="0" stopColor="#7AA2FF" stopOpacity=".5"/><stop offset="1" stopColor="#7AA2FF" stopOpacity="0"/></radialGradient>
          <radialGradient id="landing-oBa" cx="50%" cy="62%" r="60%"><stop offset="0" stopColor="#7AA2FF" stopOpacity=".85"/><stop offset="1" stopColor="#7AA2FF" stopOpacity="0"/></radialGradient>
          <radialGradient id="landing-oR" cx="50%" cy="62%" r="60%"><stop offset="0" stopColor="#FF5C6C" stopOpacity=".55"/><stop offset="1" stopColor="#FF5C6C" stopOpacity="0"/></radialGradient>
          <radialGradient id="landing-oE" cx="50%" cy="62%" r="60%"><stop offset="0" stopColor="#FF7A45" stopOpacity=".55"/><stop offset="1" stopColor="#FF7A45" stopOpacity="0"/></radialGradient>
          <radialGradient id="landing-oI" cx="50%" cy="62%" r="60%"><stop offset="0" stopColor="#EBDDBD" stopOpacity=".4"/><stop offset="1" stopColor="#EBDDBD" stopOpacity="0"/></radialGradient>
          <radialGradient id="landing-glowB" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#7AA2FF" stopOpacity=".35"/><stop offset="1" stopColor="#7AA2FF" stopOpacity="0"/></radialGradient>
          <path id="landing-s1" d="M128 300 H 242"/><path id="landing-s2" d="M318 300 H 432"/><path id="landing-s3" d="M508 300 H 622"/>
          <path id="landing-s4" d="M698 300 H 812"/><path id="landing-s5" d="M888 300 H 972"/><path id="landing-s6" d="M1048 300 H 1112"/>
          <path id="landing-sa" d="M470 262 V 140"/>
          <path id="landing-sr" d="M432 96 C 300 70, 160 140, 106 262"/>
        </defs>
        <g fill="none" strokeWidth="1.5">
          <use href="#landing-s1" stroke="#232C3D"/><use href="#landing-s2" stroke="#232C3D"/><use href="#landing-s3" stroke="#232C3D"/><use href="#landing-s4" stroke="#232C3D"/><use href="#landing-s5" stroke="#232C3D"/><use href="#landing-s6" stroke="#232C3D"/>
          <use href="#landing-s2" stroke="#7AA2FF" className="flow-dash" strokeOpacity="0.8"/><use href="#landing-s3" stroke="#7AA2FF" className="flow-dash" strokeOpacity="0.8"/>
          <use href="#landing-sa" stroke="#FF5C6C" strokeOpacity=".35"/>
          <use href="#landing-sr" stroke="#FF5C6C" className="flow-dash" strokeOpacity=".6"/>
        </g>
        <circle r="5" fill="#C7D6FF"><animateMotion dur="2.2s" repeatCount="indefinite"><mpath href="#landing-s2"/></animateMotion></circle>
        <circle r="5" fill="#C7D6FF"><animateMotion dur="2.2s" begin="1.1s" repeatCount="indefinite"><mpath href="#landing-s3"/></animateMotion></circle>
        <circle r="4" fill="#FFD1D6"><animateMotion dur="2.6s" begin=".5s" repeatCount="indefinite"><mpath href="#landing-sa"/></animateMotion></circle>
        <circle r="6" fill="#FF5C6C"><animateMotion dur="3.2s" begin="1.6s" repeatCount="indefinite"><mpath href="#landing-sr"/></animateMotion></circle>

        <g>
          <g transform="translate(49 259) scale(.62)"><circle cx="66" cy="66" r="58" fill="none" stroke="#8DAEFF" strokeOpacity=".3"/><g><animateTransform attributeName="transform" type="rotate" from="0 66 66" to="360 66 66" dur="16s" repeatCount="indefinite"/><circle cx="66" cy="8" r="4" fill="#8DAEFF"/><circle cx="116.2" cy="95" r="3" fill="#8DAEFF" fillOpacity=".7"/><circle cx="15.8" cy="95" r="3" fill="#FF7A45"/></g></g>
          <circle cx="90" cy="300" r="26" fill="#0E131D"/><circle cx="90" cy="300" r="26" fill="url(#oB)"/><circle cx="90" cy="300" r="26" fill="url(#oHi)" stroke="#fff" strokeOpacity=".14"/>
          <g transform="translate(78 288)" fill="none" stroke="#8DAEFF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="5" cy="12" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M7 12h3c2 0 3-1 4-3l1.5-2.5M10 12c2 0 3 1 4 3l1.5 2.5"/></g>
          <text x="90" y="370" textAnchor="middle" fill="#E7ECF4" fontFamily="Space Grotesk" fontWeight="600" fontSize="16">Coordinator</text>
          <text x="90" y="390" textAnchor="middle" fill="#8C98AD" fontFamily="Inter" fontSize="12">plans · re-plans</text>
        </g>
        <g>
          <g transform="translate(239 259) scale(.62)"><circle cx="66" cy="66" r="57" fill="none" stroke="#8DAEFF" strokeOpacity=".45" strokeWidth="5" strokeDasharray="1.2 13.7"/><g><animateTransform attributeName="transform" type="rotate" from="0 66 66" to="360 66 66" dur="4s" repeatCount="indefinite"/><path d="M66 6 A60 60 0 0 1 117.96 36" fill="none" stroke="#8DAEFF" strokeWidth="2.5" strokeLinecap="round"/></g></g>
          <circle cx="280" cy="300" r="26" fill="#0E131D"/><circle cx="280" cy="300" r="26" fill="url(#oB)"/><circle cx="280" cy="300" r="26" fill="url(#oHi)" stroke="#fff" strokeOpacity=".14"/>
          <g transform="translate(268 288)" fill="none" stroke="#8DAEFF" strokeWidth="1.5" strokeLinecap="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12l5.5-5.5"/></g>
          <text x="280" y="370" textAnchor="middle" fill="#E7ECF4" fontFamily="Space Grotesk" fontWeight="600" fontSize="16">Intel</text>
          <text x="280" y="390" textAnchor="middle" fill="#8C98AD" fontFamily="Inter" fontSize="12">OSV · KEV · EPSS</text>
        </g>
        <g>
          <circle cx="470" cy="300" r="70" fill="url(#glowB)"/>
          <g transform="translate(429 259) scale(.62)"><path d="M8 30V8h22M102 8h22v22M124 102v22h-22M30 124H8v-22" fill="none" stroke="#8DAEFF" strokeWidth="2.5" strokeLinecap="round"><animate attributeName="strokeOpacity" values=".5;1;.5" dur="2.4s" repeatCount="indefinite"/></path><path d="M20 66h92" stroke="#8DAEFF" strokeOpacity=".3" strokeDasharray="2 4"/></g>
          <circle cx="470" cy="300" r="26" fill="#0E131D"/><circle cx="470" cy="300" r="26" fill="url(#oBa)"/><circle cx="470" cy="300" r="26" fill="url(#oHi)" stroke="#fff" strokeOpacity=".2"/>
          <g transform="translate(458 288)" fill="none" stroke="#C7D6FF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M10 9l-3 3 3 3M14 9l3 3-3 3"/></g>
          <text x="470" y="370" textAnchor="middle" fill="#E7ECF4" fontFamily="Space Grotesk" fontWeight="600" fontSize="16">Investigator</text>
          <text x="470" y="390" textAnchor="middle" fill="#9DB8FF" fontFamily="Inter" fontSize="12">● reading code</text>
        </g>
        <g>
          <g transform="translate(619 259) scale(.62)"><circle cx="66" cy="66" r="57" fill="none" stroke="#6BE8B2" strokeOpacity=".5" strokeWidth="1.5"/><circle cx="66" cy="66" r="62" fill="none" stroke="#6BE8B2" strokeOpacity=".15"/><circle cx="66" cy="9" r="4" fill="#0E131D" stroke="#6BE8B2" strokeWidth="1.5"/></g>
          <circle cx="660" cy="300" r="26" fill="#0E131D"/><circle cx="660" cy="300" r="26" fill="url(#oB)"/><circle cx="660" cy="300" r="26" fill="url(#oHi)" stroke="#fff" strokeOpacity=".14"/>
          <g transform="translate(648 288)" fill="none" stroke="#8DAEFF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l4 4 10-10"/></g>
          <text x="660" y="370" textAnchor="middle" fill="#E7ECF4" fontFamily="Space Grotesk" fontWeight="600" fontSize="16">Verifier</text>
          <text x="660" y="390" textAnchor="middle" fill="#8C98AD" fontFamily="Inter" fontSize="12">fix · rescan</text>
        </g>
        <g>
          <g transform="translate(809 259) scale(.62)" fill="none" stroke="#8DAEFF" strokeLinecap="round" strokeWidth="1.5"><path d="M108 108 A58 58 0 0 0 124 66" strokeOpacity=".9"/><path d="M114 116 A64 64 0 0 0 130 66" strokeOpacity=".55"/><path d="M120 124 A70 70 0 0 0 136 66" strokeOpacity=".3"/></g>
          <circle cx="850" cy="300" r="26" fill="#0E131D"/><circle cx="850" cy="300" r="26" fill="url(#oB)"/><circle cx="850" cy="300" r="26" fill="url(#oHi)" stroke="#fff" strokeOpacity=".14"/>
          <g transform="translate(838 288)" fill="none" stroke="#8DAEFF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></g>
          <text x="850" y="370" textAnchor="middle" fill="#E7ECF4" fontFamily="Space Grotesk" fontWeight="600" fontSize="16">Reporting</text>
          <text x="850" y="390" textAnchor="middle" fill="#8C98AD" fontFamily="Inter" fontSize="12">24 h · 72 h drafts</text>
        </g>
        <g>
          <g transform="translate(969 259) scale(.62)"><polygon points="116.2,37 116.2,95 66,124 15.8,95 15.8,37 66,8" fill="none" stroke="#FF9B6E" strokeOpacity=".8" strokeWidth="1.5" strokeLinejoin="round"/><g fill="#FF9B6E"><circle cx="66" cy="8" r="2.5"/><circle cx="116.2" cy="37" r="2.5"/><circle cx="116.2" cy="95" r="2.5"/><circle cx="66" cy="124" r="2.5"/><circle cx="15.8" cy="95" r="2.5"/><circle cx="15.8" cy="37" r="2.5"/></g></g>
          <circle cx="1010" cy="300" r="26" fill="#0E131D"/><circle cx="1010" cy="300" r="26" fill="url(#oE)"/><circle cx="1010" cy="300" r="26" fill="url(#oHi)" stroke="#fff" strokeOpacity=".14"/>
          <g transform="translate(998 288)" fill="none" stroke="#FF9B6E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v16M7 20h10M5 7h14"/><path d="M5 7l-2.5 6a2.5 2.5 0 005 0zM19 7l-2.5 6a2.5 2.5 0 005 0z"/></g>
          <text x="1010" y="370" textAnchor="middle" fill="#FFB08F" fontFamily="Space Grotesk" fontWeight="600" fontSize="16">The law</text>
          <text x="1010" y="390" textAnchor="middle" fill="#8C98AD" fontFamily="Inter" fontSize="12">decision table</text>
        </g>
        <g>
          <g transform="translate(1109 259) scale(.62)"><g><animateTransform attributeName="transform" type="rotate" from="0 66 66" to="-360 66 66" dur="40s" repeatCount="indefinite"/><circle cx="66" cy="66" r="58" fill="none" stroke="#EBDDBD" strokeOpacity=".75" strokeWidth="4" strokeLinecap="round" strokeDasharray="0.1 9.1"/></g></g>
          <circle cx="1150" cy="300" r="26" fill="#0E131D"/><circle cx="1150" cy="300" r="26" fill="url(#oI)"/><circle cx="1150" cy="300" r="26" fill="url(#oHi)" stroke="#fff" strokeOpacity=".14"/>
          <g transform="translate(1138 288)" fill="none" stroke="#EBDDBD" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 17c2.5-5 4.5-7 5.5-6s-1.5 5 .5 5 3.5-5 5-5-0.5 4 1 4 2.5-2 3.5-3"/><path d="M3 21h18"/></g>
          <text x="1150" y="370" textAnchor="middle" fill="#EBDDBD" fontFamily="Space Grotesk" fontWeight="600" fontSize="16">Human</text>
          <text x="1150" y="390" textAnchor="middle" fill="#8C98AD" fontFamily="Inter" fontSize="12">signs the draft</text>
        </g>
        <g>
          <g transform="translate(429 55) scale(.62)"><circle cx="66" cy="66" r="56" fill="none" stroke="#FF8A96" strokeOpacity=".6" strokeWidth="1.5"/><circle cx="66" cy="66" r="63" fill="none" stroke="#FF8A96" strokeOpacity=".22" strokeDasharray="2 6"/><path d="M66 2v13M66 117v13M2 66h13M117 66h13" stroke="#FF8A96" strokeWidth="2.5" strokeLinecap="round"/></g>
          <circle cx="470" cy="96" r="26" fill="#0E131D"/><circle cx="470" cy="96" r="26" fill="url(#landing-oR)"/><circle cx="470" cy="96" r="26" fill="url(#landing-oHi)" stroke="#fff" strokeOpacity=".14"/>
          <g transform="translate(458 84)" fill="none" stroke="#FF8A96" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/></g>
          <text x="530" y="90" fill="#FF8A96" fontFamily="Space Grotesk" fontWeight="600" fontSize="16">Auditor</text>
          <text x="530" y="110" fill="#8C98AD" fontFamily="Inter" fontSize="12">sees evidence only · sends back what is not proven</text>
        </g>
        <text x="200" y="128" fill="#FF8A96" fontFamily="JetBrains Mono" fontSize="12">↺ sent back → re-plan</text>
      
    </svg>
  );
}
