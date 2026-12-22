import './maskottchen.css'

/**
 * Das Onigiri aus dem Logo (tools/logo/nodoka.svg), ruhig animiert: atmet, schaut,
 * blinzelt, zwinkert und winkt. Der Ablauf steht in maskottchen.css.
 */
export function Maskottchen() {
  return (
    <svg className="nodoka" viewBox="0 0 1024 1024" role="img" aria-label="Nodoka, ein freundliches Onigiri, winkt dir zu">
      <circle cx="512" cy="512" r="500" fill="#7fc8a0" />
      <ellipse cx="512" cy="846" rx="250" ry="26" fill="#24382f" opacity=".16" />
      <g transform="translate(77 100) scale(.85)">
        <g className="nodoka-koerper">
          <g fill="#fffdf7">
            <rect x="350" y="760" width="116" height="106" rx="53" />
            <rect x="558" y="760" width="116" height="106" rx="53" />
          </g>
          <g fill="none" stroke="#fffdf7" strokeWidth="84" strokeLinecap="round">
            <path d="M236 610L158 706" />
            <path className="nodoka-arm" d="M788 610L866 706" />
          </g>
          <path
            fill="#fffdf7"
            d="M512 206C592 206 642 256 692 344L810 556C874 676 810 794 684 794H340C214 794 150 676 214 556L332 344C382 256 432 206 512 206Z"
          />
          <path fill="#24382f" d="M390 794V684Q390 658 416 658H608Q634 658 634 684V794Z" />
          <g fill="#ffb3a0">
            <ellipse cx="312" cy="592" rx="44" ry="36" />
            <ellipse cx="712" cy="592" rx="44" ry="36" />
          </g>
          <g className="nodoka-blick">
            <g className="nodoka-auge">
              <ellipse cx="398" cy="516" rx="34" ry="44" fill="#24382f" />
              <circle cx="410" cy="498" r="12" fill="#fffdf7" />
            </g>
            <g className="nodoka-auge nodoka-auge-zwinkert">
              <ellipse cx="626" cy="516" rx="34" ry="44" fill="#24382f" />
              <circle cx="638" cy="498" r="12" fill="#fffdf7" />
            </g>
          </g>
          <g fill="none" stroke="#24382f" strokeLinecap="round">
            <path className="nodoka-lacht" strokeWidth="36" d="M346 500Q398 556 450 500" />
            <path className="nodoka-lacht nodoka-lacht-zwinkert" strokeWidth="36" d="M574 500Q626 556 678 500" />
            <path strokeWidth="30" d="M470 572Q512 612 554 572" />
          </g>
        </g>
      </g>
    </svg>
  )
}
