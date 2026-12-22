import type { MacroScript, Side } from '../engine/types';

function nodeColor(side: Side): string {
  return side === 'blue' ? '#38F2FF' : '#FF4D6D';
}

function escapeText(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function renderMacroTimelineSvg(
  macro: MacroScript,
  blueName: string,
  redName: string,
): string {
  const earlySide: Side =
    macro.tempoLean === 'BLUE EARLY' ? 'blue' : macro.tempoLean === 'RED EARLY' ? 'red' : 'blue';

  const nodes: Array<{ x: number; time: string; label: string; color: string; sub: string }> = [
    {
      x: 56,
      time: '03:30',
      label: 'SCUTTLE',
      color: macro.tempoLean === 'EVEN SCALING' ? '#FFD166' : nodeColor(earlySide),
      sub: macro.tempoLean === 'EVEN SCALING' ? 'EVEN' : Array.from((earlySide === 'blue' ? blueName : redName).toUpperCase()).slice(0, 8).join(''),
    },
    {
      x: 178,
      time: '05:30',
      label: '1ST DRAKE',
      color: nodeColor(macro.drakeEdge.side),
      sub: macro.drakeEdge.side === 'blue' ? 'BLUE' : 'RED',
    },
    {
      x: 300,
      time: '06:00',
      label: 'VOIDGRUBS',
      color: nodeColor(macro.voidgrubEdge.side),
      sub: macro.voidgrubEdge.side === 'blue' ? 'BLUE' : 'RED',
    },
    {
      x: 422,
      time: '10:00',
      label: 'DIVE WINDOW',
      color: '#FFD166',
      sub: macro.diveTargetLane,
    },
    {
      x: 544,
      time: '14:00',
      label: 'HERALD',
      color: nodeColor(macro.heraldEdge.side),
      sub: macro.heraldEdge.side === 'blue' ? 'BLUE' : 'RED',
    },
  ];

  const dots = nodes
    .map(
      (n) => `
      <g>
        <circle cx="${n.x}" cy="44" r="9" fill="#050B16" stroke="${n.color}" stroke-width="2.5" />
        <circle cx="${n.x}" cy="44" r="3.5" fill="${n.color}" />
        <text x="${n.x}" y="22" text-anchor="middle" fill="#8DA4C4" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="700">${n.time}</text>
        <text x="${n.x}" y="70" text-anchor="middle" fill="#F4F8FF" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="800">${n.label}</text>
        <text x="${n.x}" y="84" text-anchor="middle" fill="${n.color}" font-family="JetBrains Mono, monospace" font-size="9" font-weight="700">${escapeText(n.sub.toUpperCase())}</text>
      </g>`,
    )
    .join('');

  return `
    <svg viewBox="0 0 600 96" width="100%" role="img" aria-label="0-15 minute macro objective timeline" style="display:block;margin:8px 0;background:rgba(4,10,22,0.72);border:1px solid rgba(0,174,239,0.25);border-radius:9px;">
      <line x1="56" y1="44" x2="544" y2="44" stroke="rgba(141,164,196,0.35)" stroke-width="2" stroke-dasharray="4 4" />
      ${dots}
    </svg>
  `;
}
