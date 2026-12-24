/* O mealheiro da marca (public/icon.svg), de pé e a receber a moeda. */
export default function Mealheiro({ tamanho = 150, style }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="76 60 366 366" aria-hidden="true" style={{ display: "block", flex: "none", overflow: "visible", ...style }}>
      <path d="M112 260Q80 240 90 210Q100 180 120 200" stroke="#fff" strokeWidth="11" fill="none" strokeLinecap="round" />
      <rect x="165" y="372" width="34" height="54" rx="10" fill="#cfe3d9" /><rect x="292" y="372" width="34" height="54" rx="10" fill="#cfe3d9" />
      <rect x="200" y="378" width="34" height="48" rx="10" fill="#fff" /><rect x="326" y="368" width="34" height="58" rx="10" fill="#fff" />
      <ellipse cx="256" cy="280" rx="148" ry="122" fill="#fff" /><circle cx="370" cy="220" r="66" fill="#fff" />
      <path d="M330 178Q334 138 368 146Q374 166 358 178Z" fill="#8fc4ae" /><circle cx="386" cy="206" r="8" fill="#14231c" />
      <ellipse cx="415" cy="236" rx="19" ry="16" fill="#8fc4ae" /><circle cx="410" cy="235" r="3.5" fill="#14231c" /><circle cx="421" cy="235" r="3.5" fill="#14231c" />
      <g className="pj-moeda">
        <circle cx="246" cy="122" r="44" fill="#ffd36b" /><circle cx="246" cy="122" r="33" fill="none" stroke="#b97a14" strokeWidth="4" />
        <path d="M260 109a17 17 0 1 0 0 26M224 117h24M224 127h22" stroke="#8a5616" strokeWidth="5.5" fill="none" strokeLinecap="round" />
      </g>
      <path d="M196 170Q246 146 298 170L298 182Q246 160 196 182Z" fill="#fff" /><rect x="206" y="166" width="80" height="11" rx="5.5" fill="#084c39" />
    </svg>
  );
}
