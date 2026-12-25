import type { Bay, Vehicle as VehicleKind } from './types'
import React, { useId } from 'react'
import { Check } from 'lucide-react'

const colors = [
  ['#f7fafb', '#c4cad0'],
  ['#44586c', '#213145'],
  ['#a9b7c0', '#72828d'],
  ['#557eaa', '#2e547c'],
  ['#323b46', '#151d25'],
  ['#eaece9', '#b0b6b7'],
  ['#d57a59', '#ac4831'],
  ['#879894', '#536c68'],
]

// Vector artwork is local so even the parking plan works offline.
function Scenery({ road, uid }: { road: string; uid: string }) {
  return (
    <svg className="scenery" viewBox="0 0 820 396" aria-hidden="true" preserveAspectRatio="none">
      <defs>
        <pattern id={uid + 'tiles'} width="42" height="24" patternUnits="userSpaceOnUse">
          <rect width="42" height="24" fill="#e8e8e0" />
          <path
            d="M0 0H42 M0 12H42 M21 0V12 M0 12V24"
            fill="none"
            stroke="#d4d8ce"
            strokeWidth=".85"
          />
        </pattern>
        <pattern id={uid + 'cross'} width="12" height="15" patternUnits="userSpaceOnUse">
          <rect width="12" height="8" fill="white" opacity=".82" />
        </pattern>
        <pattern
          id={uid + 'hatch'}
          width="10"
          height="10"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(35)"
        >
          <path d="M1 0V10" stroke="#fff" strokeWidth="4" opacity=".77" />
        </pattern>
        <radialGradient id={uid + 'leaf'} cx=".33" cy=".18" r=".78">
          <stop stopColor="#b1d981" />
          <stop offset=".65" stopColor="#84b364" />
          <stop offset="1" stopColor="#619653" />
        </radialGradient>
        <filter id={uid + 'shadow'} x="-50%" y="-50%" width="220%" height="220%">
          <feDropShadow dx="3" dy="5" stdDeviation="3" floodOpacity=".24" floodColor="#30442e" />
        </filter>
        <g id={uid + 'tree'}>
          <circle r="24" fill="#4f8c4c" />
          {Array.from({ length: 11 }, (_, i) => (
            <circle
              key={i}
              cx={(16 * Math.cos(i * 0.57)).toFixed(3)}
              cy={(16 * Math.sin(i * 0.57)).toFixed(3)}
              r={10 + (i % 4)}
              fill={i % 3 === 0 ? '#6fa65b' : i % 3 === 1 ? '#75a859' : '#8db962'}
            />
          ))}
          <circle r="23.5" cy="-2" fill={'url(#' + uid + 'leaf)'} />
          {Array.from({ length: 58 }, (_, i) => {
            const r = 2.9 * Math.sqrt(i)
            return (
              <ellipse
                key={i}
                transform={
                  'translate(' +
                  (r * Math.cos(i * 2.4) - 2).toFixed(3) +
                  ' ' +
                  (r * Math.sin(i * 2.4) - 4).toFixed(3) +
                  ') rotate(' +
                  i * 18 +
                  ')'
                }
                rx={3 + (i % 4)}
                ry={2 + (i % 3)}
                fill={['#d7f18f', '#549248', '#3a7f40', '#a0d373'][i % 4]}
                opacity={0.16 + (i % 3) * 0.06}
              />
            )
          })}
        </g>
        <g id={uid + 'bench'} stroke="#916e4a" strokeWidth=".7">
          <rect width="36" height="13" rx="2" fill="#c89765" />
          <path d="M0 4H36 M0 8H36 M4 0V13 M32 0V13" />
        </g>
      </defs>
      <rect width="820" height="396" fill="#c9cfd0" />
      {[0, 1].map((k) => (
        <g key={k} transform={k ? 'translate(820 396) rotate(180)' : ''}>
          <path
            d="M-5 144H23 Q45 144 45 121V61 Q45 45 62 45H758 Q775 45 775 61V121Q775 144 797 144H825V-5H-5Z"
            fill={'url(#' + uid + 'tiles)'}
            stroke="#a8b0ac"
            strokeWidth="5"
          />
          <path
            d="M-5 142H23 Q43 142 43 119V61 Q43 43 62 43H758 Q777 43 777 61V119Q777 142 797 142H825"
            stroke="#fafbf5"
            strokeWidth="5"
            fill="none"
          />
          {[60, 742].map((x) => (
            <rect
              key={x}
              x={x}
              y="56"
              width="18"
              height="101"
              rx="4"
              fill={'url(#' + uid + 'hatch)'}
            />
          ))}
          <rect y="153" width="40" height="90" x="6" fill={'url(#' + uid + 'cross)'} />
          <path d="M62 198H168M255 198H310" stroke="#f7f9fa" strokeDasharray="18 13" strokeWidth="4" />
          <path d="M187 198L208 187V195H231V201H208V209Z" fill="#fff" />
          <g filter={'url(#' + uid + 'shadow)'}>
            {[180, 557].map((x) => (
              <use key={x} href={'#' + uid + 'bench'} x={x} y="12" />
            ))}
            {[
              [13, 104, 0.99],
              [15, 36, 1.48],
              [62, 5, 0.9],
              [137, 0, 1.07],
              [287, 9, 0.84],
              [318, -5, 1.15],
              [454, 5, 1.1],
              [652, 1, 1.21],
              [692, -6, 0.92],
              [790, 16, 1.4],
              [817, 84, 1.05],
            ].map(([x, y, s], i) => (
              <use
                key={i}
                href={'#' + uid + 'tree'}
                transform={`translate(${x} ${y}) scale(${s}) rotate(${i * 33})`}
              />
            ))}
          </g>
        </g>
      ))}
      <text
        x="410"
        y="203.5"
        textAnchor="middle"
        fill="#717d81"
        fontSize="15"
        fontWeight="750"
        letterSpacing="3"
      >
        {road.toUpperCase()}
      </text>
      <defs>
        <linearGradient id={uid + 'glass'} x2=".9" y2="1">
          <stop stopColor="#192a35" />
          <stop offset=".55" stopColor="#485765" />
          <stop offset="1" stopColor="#182835" />
        </linearGradient>
        <linearGradient id={uid + 'shine'}>
          <stop stopColor="#000" stopOpacity=".25" />
          <stop offset=".09" stopColor="#fff" stopOpacity=".45" />
          <stop offset=".31" stopColor="#fff" stopOpacity=".02" />
          <stop offset=".8" stopColor="#000" stopOpacity=".02" />
          <stop offset="1" stopColor="#000" stopOpacity=".35" />
        </linearGradient>
      </defs>
    </svg>
  )
}

function Vehicle({ index, bike, uid }: { index: number; bike: boolean; uid: string }) {
  const [paint, trim] = colors[[0, 4, 3, 6, 0, 1, 2, 0, 5, 4, 1, 2, 0, 3, 7, 3][index]]
  if (bike)
    return (
      <svg aria-hidden="true" className="vehicle" viewBox="0 0 60 110">
        <rect x="24" width="12" height="110" rx="6" fill="#26323a" />
        <rect x="19" y="29" width="22" height="74" rx="9" fill="#18212a" />
        <path d="M29 8L45 26L42 64L30 88L18 64L15 26Z" fill={paint} stroke={trim} strokeWidth="3" />
        <rect x="22" width="16" height="48" y="44" rx="7" fill="#2c3945" />
        <path
          d="M6 32L30 25L54 32"
          strokeWidth="6"
          strokeLinecap="round"
          stroke="#253740"
          fill="none"
        />
        <circle cx="30" cy="18" r="7" fill="#f3fafc" stroke={trim} />
        <rect x="24" y="92" width="12" height="5" rx="2" fill="#ed6d53" />
      </svg>
    )
  return (
    <svg aria-hidden="true" className="vehicle" viewBox="0 0 60 110">
      <path
        d="M14 3Q30 -1 46 3Q54 6 54 17V95Q54 105 47 107Q30 111 13 107Q6 105 6 95V17Q6 6 14 3Z"
        stroke={trim}
        strokeWidth="1.5"
        fill={paint}
      />
      <rect x="6" y="1" rx="14" width="48" height="107" fill={'url(#' + uid + 'shine)'} />
      <path d="M9 13L16 6L22 5L19 9ZM51 13L44 6L38 5L41 9Z" fill="#fffbe2" stroke={trim} />
      <path
        d="M12 14L15 23Q30 19 45 23L48 14 M12 99Q30 103 48 99"
        stroke={trim}
        strokeWidth="1"
        fill="none"
      />
      <path
        d="M10 28Q30 20 50 28L45 44Q30 40 15 44Z M10 92L15 79Q30 82 45 79L50 92Q30 97 10 92Z M9 33L13 46V76L9 86Z M51 33L47 46V76L51 86Z"
        fill={'url(#' + uid + 'glass)'}
      />
      <path d="M13 29L16 39M47 29L44 39" stroke="#fff" opacity=".26" strokeWidth="1.5" />
      <path d="M6 33Q-1 33 1 40L7 38 M54 33Q61 33 59 40L53 38" fill={paint} stroke={trim} />
      <rect x="16" y="45" width="28" height="33" rx="5" fill={paint} />
      <path d="M10 99L18 103V106L11 104Z M50 99L42 103V106L49 104Z" fill="#e95148" />
      <path d="M8 58H14M46 58H52" stroke={paint} strokeWidth="2" />
      <path d="M17 48V75" stroke="#fff" opacity=".5" />
    </svg>
  )
}

export default function Lot({
  site,
  kind,
  bays,
  selected,
  onSelect,
}: {
  site: { road: string }
  kind: VehicleKind
  bays: Bay[]
  selected?: string
  onSelect: (id: string) => void
}) {
  const uid = useId().replaceAll(':', '')
  return (
    <div className="lot">
      <Scenery road={site.road} uid={uid} />
      <div className="spaces">
        {bays.map(({ id, available }, i) => {
          const active = available && selected === id
          return (
            <button
              key={id}
              type="button"
              disabled={!available}
              aria-label={available ? 'Bay ' + id : id + ' occupied'}
              aria-pressed={active}
              className={'space' + (active ? ' selected' : '')}
              onClick={() => onSelect(id)}
            >
              {available ? (
                <>
                  {active && (
                    <span className="space-check">
                      <Check strokeWidth={3.2} size={15} />
                    </span>
                  )}
                  {id}
                </>
              ) : (
                <Vehicle index={i} bike={kind === 'bike'} uid={uid} />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
