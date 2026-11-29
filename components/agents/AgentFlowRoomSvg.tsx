"use client";

import type { AgentOrbState } from "@/lib/shared/agent-ui";
import { useMotionSafe } from "@/components/motion/useMotionSafe";

type Props = {
  states: Record<string, AgentOrbState>;
  rejections: number;
  verified: number;
  auditorCaption: string;
};

export function AgentFlowRoomSvg({
  states,
  auditorCaption,
}: Props) {
  const reduce = useMotionSafe();
  const verifierWorking = states.verifier === "working";
  return (
    <svg
      viewBox="0 0 880 330"
      role="img"
      aria-label="Live agent stage"
      className={`block h-auto min-h-[220px] w-full flex-1 overflow-visible${reduce || !verifierWorking ? " cz-no-motion" : ""}`}
    >

          <defs>
            <radialGradient id="room-iHi" cx="30%" cy="22%" r="75%"><stop offset="0" stopColor="#fff" stopOpacity=".24"/><stop offset=".45" stopColor="#fff" stopOpacity=".05"/><stop offset="1" stopColor="#fff" stopOpacity="0"/></radialGradient>
            <radialGradient id="room-iG" cx="50%" cy="62%" r="60%"><stop offset="0" stopColor="#3DDC97" stopOpacity=".45"/><stop offset="1" stopColor="#3DDC97" stopOpacity="0"/></radialGradient>
            <radialGradient id="room-iB" cx="50%" cy="62%" r="60%"><stop offset="0" stopColor="#7AA2FF" stopOpacity=".9"/><stop offset="1" stopColor="#7AA2FF" stopOpacity="0"/></radialGradient>
            <radialGradient id="room-iR" cx="50%" cy="62%" r="60%"><stop offset="0" stopColor="#FF5C6C" stopOpacity=".5"/><stop offset="1" stopColor="#FF5C6C" stopOpacity="0"/></radialGradient>
            <radialGradient id="room-iGlow" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#7AA2FF" stopOpacity=".35"/><stop offset="1" stopColor="#7AA2FF" stopOpacity="0"/></radialGradient>
            <path id="room-v1" d="M440 230 H 590"/>
          </defs>
          <g fill="none" stroke="#232C3D" strokeWidth="1.5">
            <path d="M96 230 H 224"/><path d="M276 230 H 384"/><path d="M440 230 H 590"/><path d="M650 230 H 784"/>
            <path d="M410 204 C 410 150, 432 116, 444 104" stroke="#FF5C6C" strokeOpacity=".3"/>
            <path d="M620 204 C 610 150, 490 110, 474 100" stroke="#FF5C6C" strokeOpacity=".3"/>
          </g>
          <use href="#room-v1" fill="none" stroke="#7AA2FF" strokeWidth="2" className="flow-dash" />
          <circle r="5" fill="#C7D6FF"><animateMotion dur="1.8s" repeatCount="indefinite"><mpath href="#room-v1"/></animateMotion></circle>

          <g>
            <g transform="translate(43 203) scale(.41)"><circle cx="66" cy="66" r="58" fill="none" stroke="#6BE8B2" strokeOpacity=".35" strokeWidth="2"/><circle cx="66" cy="8" r="5" fill="#6BE8B2" fillOpacity=".6"/></g>
            <circle cx="70" cy="230" r="18" fill="#0E131D"/><circle cx="70" cy="230" r="18" fill="url(#iG)"/><circle cx="70" cy="230" r="18" fill="url(#iHi)" stroke="#fff" strokeOpacity=".14"/>
            <path d="M63 230l5 5 9-9" stroke="#6BE8B2" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
          </g>
          <g>
            <g transform="translate(223 203) scale(.41)"><circle cx="66" cy="66" r="57" fill="none" stroke="#6BE8B2" strokeOpacity=".4" strokeWidth="6" strokeDasharray="1.2 13.7"/></g>
            <circle cx="250" cy="230" r="18" fill="#0E131D"/><circle cx="250" cy="230" r="18" fill="url(#iG)"/><circle cx="250" cy="230" r="18" fill="url(#iHi)" stroke="#fff" strokeOpacity=".14"/>
            <path d="M243 230l5 5 9-9" stroke="#6BE8B2" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
          </g>
          <g>
            <g transform="translate(383 203) scale(.41)"><path d="M8 30V8h22M102 8h22v22M124 102v22h-22M30 124H8v-22" fill="none" stroke="#6BE8B2" strokeOpacity=".5" strokeWidth="3.5" strokeLinecap="round"/></g>
            <circle cx="410" cy="230" r="18" fill="#0E131D"/><circle cx="410" cy="230" r="18" fill="url(#iG)"/><circle cx="410" cy="230" r="18" fill="url(#iHi)" stroke="#fff" strokeOpacity=".14"/>
            <path d="M403 230l5 5 9-9" stroke="#6BE8B2" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
          </g>
          <g>
            <circle cx="620" cy="230" r="70" fill="url(#iGlow)"/>
            <g transform="translate(575 185) scale(.68)"><circle cx="66" cy="66" r="57" fill="none" stroke="#6BE8B2" strokeOpacity=".7" strokeWidth="1.5"/><circle cx="66" cy="66" r="62" fill="none" stroke="#6BE8B2" strokeOpacity=".25"/><g><animateTransform attributeName="transform" type="rotate" from="0 66 66" to="360 66 66" dur="3s" repeatCount="indefinite"/><circle cx="66" cy="9" r="4" fill="#0E131D" stroke="#6BE8B2" strokeWidth="1.5"/></g></g>
            <circle cx="620" cy="230" r="28" fill="#0E131D"/><circle cx="620" cy="230" r="28" fill="url(#iB)"/><circle cx="620" cy="230" r="28" fill="url(#iHi)" stroke="#fff" strokeOpacity=".2"/>
            <g transform="translate(608 218)" fill="none" stroke="#E7ECF4" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l4 4 10-10"/></g>
          </g>
          <g opacity=".55">
            <circle cx="810" cy="230" r="18" fill="#0E131D" stroke="#33405A"/>
            <g transform="translate(799 219) scale(.9)" fill="none" stroke="#6B7891" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5"/></g>
          </g>
          <g>
            <g transform="translate(427 57) scale(.41)"><circle cx="66" cy="66" r="56" fill="none" stroke="#FF8A96" strokeOpacity=".65" strokeWidth="2.5"/><path d="M66 2v13M66 117v13M2 66h13M117 66h13" stroke="#FF8A96" strokeWidth="4" strokeLinecap="round"/></g>
            <circle cx="454" cy="84" r="18" fill="#0E131D"/><circle cx="454" cy="84" r="18" fill="url(#iR)"/><circle cx="454" cy="84" r="18" fill="url(#iHi)" stroke="#fff" strokeOpacity=".14"/>
            <g transform="translate(445 75) scale(.75)" fill="none" stroke="#FF8A96" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/></g>
          </g>
          <g fontFamily="Space Grotesk" fontWeight="600" fontSize="14" textAnchor="middle">
            <text x="70" y="282" fill="#B6C1D3">Coordinator</text><text x="250" y="282" fill="#B6C1D3">Intel</text><text x="410" y="282" fill="#B6C1D3">Investigator</text>
            <text x="620" y="292" fill="#E7ECF4">Verifier</text><text x="810" y="282" fill="#6B7891">Reporting</text>
            <text x="500" y="80" textAnchor="start" fill="#FF8A96">Auditor</text>
          </g>
          <text x="500" y="98" fill="#8C98AD" fontFamily="Inter" fontSize="12">{auditorCaption}</text>
        
    </svg>
  );
}
