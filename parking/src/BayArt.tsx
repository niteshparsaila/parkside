import React from 'react'

export default function BayArt({ kind }: { kind: 'car' | 'bike' }) {
  return (
    <svg className="art" viewBox="0 0 210 104" fill="none" aria-hidden="true">
      <circle cx="128" cy="81" r="67" fill="#d1efa9" />
      <path
        fill="#bcd998"
        d="M40 92V57H52V44H68V63H77V30H94V54H104V40H118V59H144V49H159V21H179V35H194V52H210V92Z"
      />
      <path
        fill="#92c47f"
        d="M19 91Q20 64 42 72Q51 49 77 72Q100 40 137 75Q152 58 169 67Q180 24 199 49L210 39V91Z"
      />
      <path d="M10 91H210" stroke="#629b6b" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M178 90V40" stroke="#345d49" strokeWidth="3" />
      <rect
        x="164"
        y="22"
        width="28"
        height="28"
        rx="5"
        stroke="#f5ffe7"
        strokeWidth="2"
        fill="#205b45"
      />
      <path
        d="M174 44V29H180Q187 29 187 34Q187 39 180 39H177V44ZM177 36H180Q183 36 183 34Q183 32 180 32H177Z"
        fill="#fff"
      />
      {kind === 'car' ? (
        <g stroke="#173d32" strokeWidth="1.4" strokeLinejoin="round">
          <path
            d="M37 79L41 68Q42 65 51 63L72 59L89 45Q93 42 102 42H132L153 51L152 55L158 61L159 81H37Z"
            fill="#eeffed"
          />
          <path d="M38 75L159 73V84H38Z" fill="#afd9bb" stroke="none" />
          <path d="M37 74V82H157L160 78V72M77 60L94 46H129L145 54L140 60Z" fill="#254c42" />
          <path d="M94 48H103L92 58H82ZM113 48H118L108 58H103Z" fill="#6a8a79" stroke="none" />
          <path d="M108 44V60M133 46L138 60" stroke="#e6f7de" strokeWidth="2.5" />
          <path
            d="M76 80Q73 70 79 60M109 60V79M133 78L141 60M99 64H104M127 64H132"
            strokeWidth=".85"
          />
          <path d="M154 58H144L148 65H159" fill="#f68053" />
          <path d="M41 68L53 66L51 71H40" fill="#eddb6b" />
          {[61, 136].map((x) => (
            <g key={x}>
              <circle cx={x} cy="79" r="12" fill="#173d32" />
              <circle cx={x} cy="79" r="7.2" fill="#d1e6d8" />
              <circle cx={x} cy="79" r="2.4" fill="#709085" />
            </g>
          ))}
          <path d="M77 57H84V62H76Z" fill="#bbe4cb" />
        </g>
      ) : (
        <g stroke="#173d32" strokeLinejoin="round" strokeWidth="3">
          {[69, 132].map((x) => (
            <g key={x}>
              <circle cx={x} cy="76" r="14" fill="#173d32" />
              <circle cx={x} cy="76" r="10" fill="#d1e6d8" />
            </g>
          ))}
          <path d="M62 51H91L101 72H118L111 43H121L132 76M102 40H122" />
          <path
            d="M52 58Q56 50 91 53L101 72H114L112 44H126L130 58L114 80H83L77 64H50Z"
            fill="#eeffed"
            strokeWidth="2"
          />
          <rect x="54" y="48" width="38" height="6" rx="3" fill="#163c30" />
          <circle cx="125" cy="40" r="7" fill="#eddb6b" />
        </g>
      )}
    </svg>
  )
}
