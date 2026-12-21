import { loadTeamProfiles } from '../data/profileLoader';
import { SYNTHETIC_BUNDLE } from '../data/syntheticTeams';
import { getAllKnownChampions } from '../engine/champions';
import {
  advanceToNextGame,
  applyDraftAction,
  createSeriesState,
  getActiveStep,
  getCurrentGame,
  getCurrentGameUsedSet,
  getDraftedRolesForSide,
  getFearlessVault,
  getSideBans,
  getSidePicks,
  getSideTeams,
  setGameIndex,
  swapCurrentGameSides,
  undoDraftAction,
} from '../engine/draftState';
import {
  autoCompleteCurrentGame,
  computeBaitOptions,
  computeGambitRecommendations,
  simulateFlexShock,
} from '../engine/gambitEngine';
import { synthesizeMacroScript } from '../engine/macroScript';
import { evaluateTeamPoolCliffs } from '../engine/poolCliff';
import { renderMacroTimelineSvg } from './macroTimelineSvg';
import type {
  FlexShockResult,
  Role,
  SeriesFormat,
  SeriesState,
  TeamScoutingBundle,
} from '../engine/types';
import { logger, type LogEntry } from '../utils/logger';

function esc(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export async function mountWarRoomApp(root: HTMLElement): Promise<void> {
  const { localGridBundle, activeBundle: initialBundle } = await loadTeamProfiles();
  let activeBundle: TeamScoutingBundle = initialBundle;
  let format: SeriesFormat = 'BO5';
  let series: SeriesState = createSeriesState(activeBundle.teams[0], activeBundle.teams[1], format);

  let searchQuery = '';
  let roleFilter: Role | 'ALL' = 'ALL';
  let shockChamp = 'Aurora';
  let shockRole: Role = 'TOP';
  let lastShock: FlexShockResult | null = null;
  let debugOpen = false;

  root.innerHTML = `
    <div class="war-shell">
      <header class="cmd-bar">
        <div class="brand-group">
          <div class="brand-title">FEARLESS <span>GAMBIT</span></div>
          <span class="source-pill" id="source-pill">LOADING</span>
        </div>
        <div class="cmd-controls">
          <select class="ctrl-select" id="select-team-a" aria-label="Team A"></select>
          <span style="font-family:var(--font-mono);font-size:11px;color:var(--muted);">VS</span>
          <select class="ctrl-select" id="select-team-b" aria-label="Team B"></select>
          <select class="ctrl-select" id="select-format" aria-label="Series format">
            <option value="BO5">BO5</option>
            <option value="BO3">BO3</option>
          </select>
          <button class="btn" id="btn-toggle-source" style="display:none;">SWITCH TO DEMO</button>
          <button class="btn" id="btn-import-json">IMPORT JSON</button>
          <input type="file" id="import-file" accept=".json" style="display:none;" />
          <button class="btn gold" id="btn-export-brief">EXPORT BRIEF (.MD)</button>
          <button class="btn" id="btn-debug">LOG DRAWER (F9)</button>
        </div>
      </header>

      <div class="series-bar">
        <div class="game-tabs" id="game-tabs"></div>
        <div class="vault-strip" id="vault-strip"></div>
      </div>

      <section class="main-grid">
        <div class="panel">
          <div class="panel-head">
            <h2 class="panel-title">20-STEP HARD FEARLESS DRAFT STAGE</h2>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="btn primary" id="btn-autofill">AUTO-FILL GAME</button>
              <button class="btn" id="btn-next-game">NEXT GAME &rarr;</button>
            </div>
          </div>
          <div class="draft-board" id="draft-board"></div>

          <div class="picker-toolbar">
            <input class="search-input" id="champ-search" placeholder="Filter champion..." />
            <div class="role-pills" id="role-pills">
              ${(['ALL', 'TOP', 'JGL', 'MID', 'BOT', 'SUP'] as const)
                .map((r) => `<button class="role-pill ${r === 'ALL' ? 'active' : ''}" data-role="${r}">${r}</button>`)
                .join('')}
            </div>
          </div>
          <div class="champ-grid" id="champ-grid"></div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <h2 class="panel-title">BO5 BAIT &amp; PINCH GAMBIT ENGINE</h2>
            <span style="font-family:var(--font-mono);font-size:10px;color:var(--muted);" id="step-summary"></span>
          </div>
          <div class="rec-list" id="rec-list"></div>
          <div class="bait-box" id="bait-box"></div>
          <div class="shock-box">
            <div class="bait-title" style="color:var(--blue-glow);">30-SECOND FLEX SHOCK WHAT-IF SANDBOX</div>
            <div class="shock-controls">
              <select class="ctrl-select" id="shock-champ" aria-label="Shock champion">
                ${['Aurora', 'Poppy', 'Neeko', 'Jayce', 'Gragas', 'Sylas', 'Skarner', 'Maokai']
                  .map((c) => `<option value="${c}">${c}</option>`)
                  .join('')}
              </select>
              <select class="ctrl-select" id="shock-role" aria-label="Assumed role">
                ${(['TOP', 'JGL', 'MID', 'BOT', 'SUP'] as Role[])
                  .map((r) => `<option value="${r}">${r}</option>`)
                  .join('')}
              </select>
              <button class="btn primary" id="btn-sim-shock">SIMULATE SHOCK</button>
            </div>
            <div class="shock-result" id="shock-result">
              Pick a surprise flex champion and lane to test instant pool stress delta and counter-picks.
            </div>
          </div>
        </div>
      </section>

      <section class="bottom-grid">
        <div class="panel">
          <div class="panel-head">
            <h2 class="panel-title">CHAMPION POOL CLIFF VISUALIZER</h2>
            <span style="font-family:var(--font-mono);font-size:10px;color:var(--muted);">CLIFF &le; 2 COMFORT LEFT</span>
          </div>
          <div class="cliff-columns" id="cliff-columns"></div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <h2 class="panel-title">0-15 MIN MACRO SCRIPT &amp; SERIES EDGE</h2>
            <span style="font-family:var(--font-mono);font-size:10px;color:var(--gold);" id="tempo-badge"></span>
          </div>
          <div id="macro-panel"></div>
        </div>
      </section>
    </div>

    <aside class="debug-drawer hidden" id="debug-drawer" aria-label="Debug telemetry log drawer">
      <div class="debug-head">
        <span id="debug-meta">WAR ROOM TELEMETRY</span>
        <div style="display:flex;gap:6px;">
          <button class="btn" id="btn-export-log">EXPORT app.jsonl</button>
          <button class="btn" id="btn-close-debug">CLOSE</button>
        </div>
      </div>
      <div class="debug-body" id="debug-body"></div>
    </aside>
  `;

  const sourcePill = document.getElementById('source-pill')!;
  const selA = document.getElementById('select-team-a') as HTMLSelectElement;
  const selB = document.getElementById('select-team-b') as HTMLSelectElement;
  const selFormat = document.getElementById('select-format') as HTMLSelectElement;
  const btnToggleSource = document.getElementById('btn-toggle-source') as HTMLButtonElement;
  const btnImportJson = document.getElementById('btn-import-json')!;
  const importFile = document.getElementById('import-file') as HTMLInputElement;
  const gameTabs = document.getElementById('game-tabs')!;
  const vaultStrip = document.getElementById('vault-strip')!;
  const draftBoard = document.getElementById('draft-board')!;
  const champSearch = document.getElementById('champ-search') as HTMLInputElement;
  const rolePills = document.getElementById('role-pills')!;
  const champGrid = document.getElementById('champ-grid')!;
  const recList = document.getElementById('rec-list')!;
  const baitBox = document.getElementById('bait-box')!;
  const stepSummary = document.getElementById('step-summary')!;
  const shockChampSel = document.getElementById('shock-champ') as HTMLSelectElement;
  const shockRoleSel = document.getElementById('shock-role') as HTMLSelectElement;
  const shockResultEl = document.getElementById('shock-result')!;
  const cliffColumns = document.getElementById('cliff-columns')!;
  const macroPanel = document.getElementById('macro-panel')!;
  const tempoBadge = document.getElementById('tempo-badge')!;
  const debugDrawer = document.getElementById('debug-drawer')!;
  const debugBody = document.getElementById('debug-body')!;
  const debugMeta = document.getElementById('debug-meta')!;
  const btnNextGame = document.getElementById('btn-next-game') as HTMLButtonElement;

  function appendDebug(entry: LogEntry): void {
    const row = document.createElement('div');
    row.className = 'debug-line';
    const data = entry.data ? ` ${JSON.stringify(entry.data)}` : '';
    row.textContent = `${entry.ts.slice(11, 23)} [${entry.level.toUpperCase()}] ${entry.scope}.${entry.event}${data}`;
    debugBody.appendChild(row);
    while (debugBody.children.length > 90) debugBody.firstChild?.remove();
    debugBody.scrollTop = debugBody.scrollHeight;
  }
  for (const existing of logger.getRecent(40)) appendDebug(existing);
  logger.subscribe(appendDebug);

  function populateTeamSelectors(): void {
    const opts = activeBundle.teams
      .map((t) => `<option value="${esc(t.id)}">${esc(t.name)} (${Math.round(t.winRate * 100)}%)</option>`)
      .join('');
    selA.innerHTML = opts;
    selB.innerHTML = opts;
    selA.value = series.teamA.id;
    selB.value = series.teamB.id;

    if (activeBundle.source === 'LOCAL_GRID') {
      sourcePill.textContent = `LOCAL GRID LIVE (${activeBundle.teams.length} TEAMS)`;
      sourcePill.classList.remove('demo');
    } else if (activeBundle.source === 'IMPORTED_JSON') {
      sourcePill.textContent = `IMPORTED JSON (${activeBundle.teams.length} TEAMS)`;
      sourcePill.classList.remove('demo');
    } else {
      sourcePill.textContent = 'SYNTHETIC DEMO';
      sourcePill.classList.add('demo');
    }

    if (localGridBundle) {
      btnToggleSource.style.display = 'inline-block';
      btnToggleSource.textContent = activeBundle.source === 'LOCAL_GRID' ? 'SWITCH TO DEMO' : 'USE LOCAL GRID';
    }
  }

  function renderAll(): void {
    const game = getCurrentGame(series);
    const { blue, red } = getSideTeams(series);
    const step = getActiveStep(series);
    const vault = getFearlessVault(series);
    const vaultKeys = new Set(vault.keys());
    const usedKeys = getCurrentGameUsedSet(series);

    // Game tabs
    gameTabs.innerHTML = series.games
      .map((g, idx) => {
        const cls = ['game-tab', idx === series.currentGameIndex ? 'active' : '', g.completed ? 'done' : '']
          .filter(Boolean)
          .join(' ');
        const tag = g.completed ? ' DONE' : '';
        return `<button class="${cls}" data-game-idx="${idx}">G${g.gameNumber}${tag}</button>`;
      })
      .join('');

    btnNextGame.disabled = series.currentGameIndex + 1 >= series.games.length;

    // Hard Fearless Vault strip
    if (vault.size === 0) {
      vaultStrip.innerHTML = `<span class="vault-label">FEARLESS VAULT (0 LOCKED)</span><span style="font-size:11px;color:var(--muted);">Complete Game 1 picks to lock champions permanently across Games 2-${series.games.length}.</span>`;
    } else {
      const chips = Array.from(vault.values())
        .map((v) => `<span class="vault-chip">G${v.lockedInGame} ${esc(v.champion)}</span>`)
        .join('');
      vaultStrip.innerHTML = `<span class="vault-label">FEARLESS VAULT (${vault.size} LOCKED)</span>${chips}`;
    }

    // 20-step draft board
    const blueBans = getSideBans(game, 'blue');
    const redBans = getSideBans(game, 'red');
    const bluePicks = getSidePicks(game, 'blue');
    const redPicks = getSidePicks(game, 'red');

    const renderBans = (bans: typeof blueBans) =>
      Array.from({ length: 5 }, (_, i) => {
        const b = bans[i];
        return `<div class="ban-slot ${b ? 'filled' : ''}">${b ? esc(b.champion) : `B${i + 1}`}</div>`;
      }).join('');

    const renderPicks = (picks: typeof bluePicks, side: 'blue' | 'red') =>
      Array.from({ length: 5 }, (_, i) => {
        const p = picks[i];
        const isNext = step && step.side === side && step.type === 'pick' && step.slotIndex === i;
        return `<div class="pick-slot ${p ? `filled ${side}` : ''} ${isNext ? 'active-slot' : ''}">
          <span>${p ? esc(p.champion) : `${side === 'blue' ? 'B' : 'R'}${i + 1}`}</span>
          <span style="font-size:9px;color:var(--muted);">${p?.assignedRole ?? ''}</span>
        </div>`;
      }).join('');

    draftBoard.innerHTML = `
      <div class="side-col">
        <div class="side-header blue"><span>BLUE: ${esc(blue.name)}</span><span>${Math.round(blue.blueWinRate * 100)}% WR</span></div>
        <div class="ban-row">${renderBans(blueBans)}</div>
        <div class="pick-list">${renderPicks(bluePicks, 'blue')}</div>
      </div>
      <div class="draft-center">
        <div>
          <div class="step-badge">GAME ${game.gameNumber} / ${series.games.length}</div>
          <div class="active-action-label" style="color:${step ? (step.side === 'blue' ? 'var(--blue-glow)' : '#ff8fa3') : 'var(--green)'};margin-top:6px;">
            ${step ? `${step.side.toUpperCase()} ${step.type.toUpperCase()}` : 'DRAFT COMPLETE'}
          </div>
          <div style="font-family:var(--font-mono);font-size:10px;color:var(--muted);margin-top:4px;">
            ${step ? `STEP ${step.index + 1}/20 (P${step.phase})` : '20/20 LOCKED'}
          </div>
        </div>
        <div class="center-btns">
          <button class="btn" id="btn-undo" ${game.actions.length === 0 ? 'disabled' : ''}>UNDO</button>
          <button class="btn" id="btn-swap">SWAP SIDES</button>
        </div>
      </div>
      <div class="side-col">
        <div class="side-header red"><span>RED: ${esc(red.name)}</span><span>${Math.round(red.redWinRate * 100)}% WR</span></div>
        <div class="ban-row">${renderBans(redBans)}</div>
        <div class="pick-list">${renderPicks(redPicks, 'red')}</div>
      </div>
    `;

    document.getElementById('btn-undo')?.addEventListener('click', () => {
      const removed = undoDraftAction(series);
      if (removed) {
        logger.info('draft', 'action_undone', { game: game.gameNumber, champion: removed.champion });
        renderAll();
      }
    });
    document.getElementById('btn-swap')?.addEventListener('click', () => {
      swapCurrentGameSides(series);
      logger.info('draft', 'sides_swapped', { game: game.gameNumber });
      renderAll();
    });

    // Champion picker
    const rosterExtras = [
      ...blue.priorityBans,
      ...red.priorityBans,
      ...blue.players.flatMap((p) => p.championPool.map((e) => e.champion)),
      ...red.players.flatMap((p) => p.championPool.map((e) => e.champion)),
    ];
    const allChamps = getAllKnownChampions(rosterExtras).filter((ch) => {
      const matchQuery = !searchQuery || ch.name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchRole = roleFilter === 'ALL' || ch.roles.includes(roleFilter);
      return matchQuery && matchRole;
    });

    champGrid.innerHTML = allChamps
      .map((ch) => {
        const lock = vault.get(ch.name.toLowerCase());
        const used = usedKeys.has(ch.name.toLowerCase());
        const disabled = !step || Boolean(lock) || used;
        const metaText = lock ? `LOCK G${lock.lockedInGame}` : used ? 'USED' : ch.roles.join('/');
        return `<button class="champ-btn ${lock ? 'vaulted' : ''}" data-champ="${esc(ch.name)}" ${disabled ? 'disabled' : ''}>
          <span class="champ-name">${esc(ch.name)}</span>
          <span class="champ-meta">${esc(metaText)}</span>
        </button>`;
      })
      .join('');

    // Gambit recommendations
    stepSummary.textContent = step ? `ACTIVE: ${step.side.toUpperCase()} ${step.type.toUpperCase()}` : 'READY FOR NEXT GAME';
    const recs = computeGambitRecommendations(series, 5);
    if (recs.length === 0) {
      recList.innerHTML = `<div class="rec-card"><p class="rec-rationale">Game ${game.gameNumber} draft is complete. Click <strong>NEXT GAME</strong> to advance and watch the Hard Fearless Vault squeeze both rosters.</p></div>`;
    } else {
      recList.innerHTML = recs
        .map((r) => {
          const tagCls =
            r.tag === 'PINCH CLIFF' ? 'pinch' : r.tag === 'FLEX SHIELD' ? 'flex' : r.tag === 'DENY SIGNATURE' ? 'deny' : '';
          return `
            <div class="rec-card">
              <div class="rec-top">
                <div class="rec-champ">
                  <span>${esc(r.champion)}</span>
                  <span style="font-size:10px;color:var(--muted);">${r.flexRoles.join('/')}</span>
                  <span class="gambit-tag ${tagCls}">${esc(r.tag)}</span>
                </div>
                <button class="btn primary" data-apply-champ="${esc(r.champion)}" data-apply-role="${r.primaryRole}">APPLY</button>
              </div>
              <p class="rec-rationale">${esc(r.rationale)}</p>
              <div class="rec-metrics">
                <span>IMM ${r.immediateScore}</span>
                <span>PINCH ${r.pinchScore}</span>
                <span>FLEX ${r.flexScore}</span>
                <span>2-PLY ${r.twoPlyNetScore}</span>
                <span class="rec-leverage">BO5 +${r.seriesLeverageDelta}%</span>
              </div>
              ${r.anticipatedReply ? `<div style="font-family:var(--font-mono);font-size:9.5px;color:#b7c9e6;">EXPECTED REPLY (${r.anticipatedReply.actionType.toUpperCase()}): <strong>${esc(r.anticipatedReply.champion)}</strong> (${r.anticipatedReply.role})</div>` : ''}
            </div>`;
        })
        .join('');
    }

    // Bait & Trade callout
    const baits = computeBaitOptions(series);
    if (baits.length > 0) {
      const b = baits[0];
      baitBox.innerHTML = `
        <div class="bait-title">BAIT &amp; TRADE LINE (BO5 NET +${(b.seriesGainPct - b.immediateCostPct).toFixed(1)}%)</div>
        <p class="bait-copy">${esc(b.rationale)}</p>
      `;
    } else if (series.currentGameIndex + 1 >= series.games.length) {
      baitBox.innerHTML = `
        <div class="bait-title">BAIT &amp; TRADE LINE</div>
        <p class="bait-copy">Final deciding game reached. Prioritize pure comfort mastery and win-condition execution over future pool traps.</p>
      `;
    } else {
      baitBox.innerHTML = `
        <div class="bait-title">BAIT &amp; TRADE LINE</div>
        <p class="bait-copy">All high-priority opponent comfort anchors are currently drafted or vaulted. Shift focus to synergistic team-comp wins.</p>
      `;
    }

    // Pool Cliff visualizer
    const blueCliffs = evaluateTeamPoolCliffs(blue, vaultKeys, usedKeys, getDraftedRolesForSide(series, 'blue'));
    const redCliffs = evaluateTeamPoolCliffs(red, vaultKeys, usedKeys, getDraftedRolesForSide(series, 'red'));
    const renderCliffCol = (title: string, color: string, cliffs: typeof blueCliffs) => `
      <div>
        <div style="font-family:var(--font-mono);font-size:11px;font-weight:800;color:${color};margin-bottom:8px;">${esc(title)}</div>
        ${cliffs
          .map((c) => {
            const pct = c.totalComfort > 0 ? Math.round((c.remainingComfort / c.totalComfort) * 100) : 0;
            const alert =
              c.severity === 'CLIFF'
                ? ' <span class="badge-cliff">CLIFF</span>'
                : c.severity === 'WARNING'
                  ? ' <span class="badge-warn">WARN</span>'
                  : '';
            return `
              <div class="cliff-row">
                <div class="cliff-head">
                  <span><strong>${c.role}</strong> ${esc(c.playerName)}${alert}</span>
                  <span>${c.remainingComfort}/${c.totalComfort}</span>
                </div>
                <div class="cliff-bar"><div class="cliff-fill ${c.severity}" style="width:${pct}%"></div></div>
                <div class="cliff-picks">${c.topRemaining.length ? esc(c.topRemaining.join(', ')) : 'No comfort picks left'}</div>
              </div>`;
          })
          .join('')}
      </div>
    `;
    cliffColumns.innerHTML =
      renderCliffCol(`BLUE: ${blue.name}`, 'var(--blue-glow)', blueCliffs) +
      renderCliffCol(`RED: ${red.name}`, '#ff8fa3', redCliffs);

    // Macro Script
    const macro = synthesizeMacroScript(series);
    tempoBadge.textContent = macro.tempoLean;
    macroPanel.innerHTML = `
      <div class="prob-bar-wrap">
        <div class="prob-labels">
          <span style="color:var(--blue-glow);">${esc(blue.name)} ${macro.seriesWinProbBlue}%</span>
          <span style="color:#ff8fa3;">${esc(red.name)} ${100 - macro.seriesWinProbBlue}%</span>
        </div>
        <div class="prob-track"><div class="prob-fill" style="width:${macro.seriesWinProbBlue}%"></div></div>
      </div>
      ${renderMacroTimelineSvg(macro, blue.name, red.name)}
      <div class="macro-cards">
        <div class="macro-card">
          <div class="macro-k">06:00 VOIDGRUBS</div>
          <div class="macro-v" style="color:${macro.voidgrubEdge.side === 'blue' ? 'var(--blue-glow)' : '#ff8fa3'}">${esc(macro.voidgrubEdge.label)}</div>
        </div>
        <div class="macro-card">
          <div class="macro-k">05:30 FIRST DRAKE</div>
          <div class="macro-v" style="color:${macro.drakeEdge.side === 'blue' ? 'var(--blue-glow)' : '#ff8fa3'}">${esc(macro.drakeEdge.label)}</div>
        </div>
        <div class="macro-card">
          <div class="macro-k">14:00 RIFT HERALD</div>
          <div class="macro-v" style="color:${macro.heraldEdge.side === 'blue' ? 'var(--blue-glow)' : '#ff8fa3'}">${esc(macro.heraldEdge.label)}</div>
        </div>
      </div>
      <p class="macro-line"><strong>Jungle Script:</strong> ${esc(macro.junglePathForecast)}</p>
      <p class="macro-line"><strong>First-Tower Dive Target (${macro.diveTargetLane}):</strong> ${esc(macro.diveReason)}</p>
      <p class="macro-line"><strong style="color:var(--blue-glow);">Blue Win Cond:</strong> ${esc(macro.winConditions.blue)}</p>
      <p class="macro-line"><strong style="color:#ff8fa3;">Red Win Cond:</strong> ${esc(macro.winConditions.red)}</p>
    `;

    // Render Flex Shock result if simulated (or reset stale text cleanly)
    if (lastShock) {
      shockResultEl.innerHTML = `
        <div><strong>${esc(lastShock.headline)}</strong> | Blue Stress Δ: ${lastShock.stressDeltaBlue >= 0 ? '+' : ''}${lastShock.stressDeltaBlue} | Red Stress Δ: ${lastShock.stressDeltaRed >= 0 ? '+' : ''}${lastShock.stressDeltaRed} | Bo5 Shift: <strong>${lastShock.seriesLeverageShiftPct >= 0 ? '+' : ''}${lastShock.seriesLeverageShiftPct}%</strong></div>
        <div style="margin-top:4px;color:#b8d7f5;">
          ${lastShock.counterResponses.map((cr) => `&bull; <strong>${esc(cr.champion)} (${cr.role})</strong>: ${esc(cr.reason)}`).join('<br/>')}
        </div>
      `;
    } else {
      shockResultEl.textContent = 'Pick a surprise flex champion and lane to test instant pool stress delta and counter-picks.';
    }

    debugMeta.textContent = `TELEMETRY | ${activeBundle.source} | G${game.gameNumber} | VAULT ${vault.size}`;
  }

  function rebuildSeries(): void {
    const teamA = activeBundle.teams.find((t) => t.id === selA.value) ?? activeBundle.teams[0];
    const teamB = activeBundle.teams.find((t) => t.id === selB.value) ?? activeBundle.teams[1] ?? activeBundle.teams[0];
    format = selFormat.value as SeriesFormat;
    series = createSeriesState(teamA, teamB, format);
    lastShock = null;
    logger.info('series', 'rebuilt', { teamA: teamA.name, teamB: teamB.name, format });
    renderAll();
  }

  // Event delegation
  gameTabs.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-game-idx]');
    if (!btn) return;
    setGameIndex(series, Number(btn.dataset.gameIdx));
    logger.info('series', 'game_tab_switched', { game: series.currentGameIndex + 1 });
    renderAll();
  });

  champGrid.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-champ]');
    if (!btn || btn.disabled) return;
    const champ = btn.dataset.champ!;
    const act = applyDraftAction(series, champ);
    if (act) {
      logger.info('draft', 'action_applied', { game: series.currentGameIndex + 1, ...act });
      renderAll();
    }
  });

  recList.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-apply-champ]');
    if (!btn) return;
    const champ = btn.dataset.applyChamp!;
    const role = btn.dataset.applyRole as Role;
    const act = applyDraftAction(series, champ, role);
    if (act) {
      logger.info('gambit', 'recommendation_applied', { game: series.currentGameIndex + 1, ...act });
      renderAll();
    }
  });

  rolePills.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-role]');
    if (!btn) return;
    roleFilter = btn.dataset.role as Role | 'ALL';
    for (const pill of Array.from(rolePills.querySelectorAll('.role-pill'))) {
      pill.classList.toggle('active', pill === btn);
    }
    renderAll();
  });

  champSearch.addEventListener('input', () => {
    searchQuery = champSearch.value;
    renderAll();
  });

  selA.addEventListener('change', rebuildSeries);
  selB.addEventListener('change', rebuildSeries);
  selFormat.addEventListener('change', rebuildSeries);

  btnToggleSource.addEventListener('click', () => {
    if (!localGridBundle) return;
    activeBundle = activeBundle.source === 'LOCAL_GRID' ? SYNTHETIC_BUNDLE : localGridBundle;
    series = createSeriesState(activeBundle.teams[0], activeBundle.teams[1], format);
    lastShock = null;
    populateTeamSelectors();
    logger.info('data', 'source_toggled', { source: activeBundle.source });
    renderAll();
  });

  btnImportJson.addEventListener('click', () => importFile.click());
  importFile.addEventListener('change', () => {
    const file = importFile.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as TeamScoutingBundle;
        if (!parsed || !Array.isArray(parsed.teams) || parsed.teams.length < 2) {
          throw new Error('Expected JSON bundle with teams[] (>= 2 teams).');
        }
        activeBundle = { ...parsed, source: 'IMPORTED_JSON' };
        series = createSeriesState(activeBundle.teams[0], activeBundle.teams[1], format);
        lastShock = null;
        populateTeamSelectors();
        renderAll();
        logger.info('data', 'json_imported', { teams: activeBundle.teams.length });
      } catch (err) {
        logger.error('data', 'json_import_failed', { error: String(err) });
      }
    };
    reader.readAsText(file);
  });

  document.getElementById('btn-autofill')!.addEventListener('click', () => {
    const count = autoCompleteCurrentGame(series);
    logger.info('draft', 'autofill_completed', { game: series.currentGameIndex + 1, stepsApplied: count });
    renderAll();
  });

  btnNextGame.addEventListener('click', () => {
    if (advanceToNextGame(series)) {
      logger.info('series', 'advanced_game', { game: series.currentGameIndex + 1, vaulted: getFearlessVault(series).size });
      renderAll();
    }
  });

  document.getElementById('btn-sim-shock')!.addEventListener('click', () => {
    shockChamp = shockChampSel.value;
    shockRole = shockRoleSel.value as Role;
    lastShock = simulateFlexShock(series, shockChamp, shockRole);
    logger.info('gambit', 'flex_shock_simulated', {
      champion: shockChamp,
      role: shockRole,
      shiftPct: lastShock.seriesLeverageShiftPct,
    });
    renderAll();
  });

  document.getElementById('btn-export-brief')!.addEventListener('click', () => {
    const { blue, red } = getSideTeams(series);
    const game = getCurrentGame(series);
    const vault = Array.from(getFearlessVault(series).values());
    const macro = synthesizeMacroScript(series);
    const recs = computeGambitRecommendations(series, 3);
    const md = [
      `# Fearless Gambit Coach Brief: ${blue.name} vs ${red.name} (${series.format} G${game.gameNumber})`,
      '',
      `- Data Source: ${activeBundle.source}`,
      `- Projected Win Edge: ${blue.name} ${macro.seriesWinProbBlue}% vs ${red.name} ${100 - macro.seriesWinProbBlue}%`,
      `- Tempo Lean: ${macro.tempoLean}`,
      `- Hard Fearless Vault (${vault.length} locked): ${vault.map((v) => `${v.champion} (G${v.lockedInGame})`).join(', ') || 'None yet'}`,
      '',
      '## 0-15 Min Macro Script',
      `- Jungle Path: ${macro.junglePathForecast}`,
      `- Voidgrubs: ${macro.voidgrubEdge.label}`,
      `- First Drake: ${macro.drakeEdge.label}`,
      `- Rift Herald: ${macro.heraldEdge.label}`,
      `- Dive Target (${macro.diveTargetLane}): ${macro.diveReason}`,
      '',
      '## Top Gambit Calls',
      ...recs.map((r, i) => `${i + 1}. **${r.champion}** (${r.tag}, BO5 +${r.seriesLeverageDelta}%): ${r.rationale}`),
      '',
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fearless-brief-g${game.gameNumber}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    logger.info('export', 'coach_brief_downloaded', { game: game.gameNumber });
  });

  function toggleDebug(): void {
    debugOpen = !debugOpen;
    debugDrawer.classList.toggle('hidden', !debugOpen);
  }
  document.getElementById('btn-debug')!.addEventListener('click', toggleDebug);
  document.getElementById('btn-close-debug')!.addEventListener('click', toggleDebug);
  document.getElementById('btn-export-log')!.addEventListener('click', () => logger.exportJsonl());
  window.addEventListener('keydown', (ev) => {
    if (ev.code === 'F9') {
      ev.preventDefault();
      toggleDebug();
    }
  });

  populateTeamSelectors();
  renderAll();
  logger.info('app', 'war_room_mounted', { source: activeBundle.source, teams: activeBundle.teams.length });
}
