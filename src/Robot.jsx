export default function Robot({ talking }) {
  return (
    <svg id="robot" className={talking ? 'talking' : undefined} viewBox="0 0 120 140" role="img" aria-label="प्रहरी पोशाकमा रोबोट इन्स्पेक्टर">
      {/* body / uniform */}
      <path d="M14 140V112Q14 98 34 98H86Q106 98 106 112V140Z" fill="#1d3a6e" stroke="#0e1d3a" strokeWidth="2"/>
      <rect x="10" y="100" width="16" height="7" rx="2" fill="#b3122e"/>
      <rect x="94" y="100" width="16" height="7" rx="2" fill="#b3122e"/>
      <path d="M46 96L60 114L74 96Z" fill="#e8edf6"/>
      <path d="M60 114L55 140H65Z" fill="#b3122e"/>
      <path d="M72 116H90V128Q90 134 81 137Q72 134 72 128Z" fill="#e0b13a" stroke="#8a6a12" strokeWidth="1.5"/>
      <rect x="28" y="118" width="22" height="8" rx="2" fill="#e8edf6"/>
      {/* neck + head */}
      <rect x="52" y="90" width="16" height="9" fill="#8d9bb3"/>
      <rect x="22" y="62" width="8" height="18" rx="3" fill="#8d9bb3"/>
      <rect x="90" y="62" width="8" height="18" rx="3" fill="#8d9bb3"/>
      <rect x="30" y="42" width="60" height="52" rx="14" fill="#d5dde9" stroke="#8d9bb3" strokeWidth="2"/>
      {/* eyes + mouth */}
      <circle className="eye" cx="46" cy="66" r="7" fill="#14284b"/>
      <circle className="eye" cx="74" cy="66" r="7" fill="#14284b"/>
      <circle cx="48" cy="64" r="2" fill="#fff"/><circle cx="76" cy="64" r="2" fill="#fff"/>
      <rect id="mouth" x="49" y="80" width="22" height="4" rx="2" fill="#14284b"/>
      {/* police cap */}
      <path d="M30 46Q30 14 60 14Q90 14 90 46Z" fill="#1d3a6e" stroke="#0e1d3a" strokeWidth="2"/>
      <rect x="29" y="38" width="62" height="9" fill="#14284b"/>
      <rect x="29" y="38" width="62" height="3" fill="#b3122e"/>
      <path d="M32 47Q60 58 88 47V44H32Z" fill="#0e1d3a"/>
      <circle cx="60" cy="28" r="8" fill="#e0b13a" stroke="#8a6a12" strokeWidth="1.5"/>
      <polygon points="60,22 62,27 67,27 63,30.5 64.5,35 60,32 55.5,35 57,30.5 53,27 58,27" fill="#b3122e"/>
    </svg>
  )
}
