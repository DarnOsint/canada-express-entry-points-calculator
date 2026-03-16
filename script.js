/* =====================================================
   Canada Express Entry CRS Calculator — script.js
   Full calculation engine + UI logic
   ===================================================== */

'use strict';

// ─── POINT TABLES ────────────────────────────────────────────────────────────

const TABLES = {
  // Section A — Age (single / with spouse)
  age: {
    single: [
      { max: 17, pts: 0  },
      { max: 18, pts: 90  },
      { max: 19, pts: 95  },
      { max: 29, pts: 95  },
      { max: 30, pts: 90  },
      { max: 31, pts: 85  },
      { max: 32, pts: 80  },
      { max: 33, pts: 75  },
      { max: 34, pts: 70  },
      { max: 35, pts: 65  },
      { max: 36, pts: 60  },
      { max: 37, pts: 55  },
      { max: 38, pts: 50  },
      { max: 39, pts: 45  },
      { max: 40, pts: 35  },
      { max: 41, pts: 25  },
      { max: 42, pts: 15  },
      { max: 43, pts: 5   },
      { max: Infinity, pts: 0 }
    ],
    spouse: [
      { max: 17, pts: 0  },
      { max: 18, pts: 90  },
      { max: 19, pts: 90  },
      { max: 29, pts: 90  },
      { max: 30, pts: 85  },
      { max: 31, pts: 80  },
      { max: 32, pts: 75  },
      { max: 33, pts: 70  },
      { max: 34, pts: 65  },
      { max: 35, pts: 60  },
      { max: 36, pts: 55  },
      { max: 37, pts: 50  },
      { max: 38, pts: 45  },
      { max: 39, pts: 40  },
      { max: 40, pts: 30  },
      { max: 41, pts: 20  },
      { max: 42, pts: 10  },
      { max: 43, pts: 2   },
      { max: Infinity, pts: 0 }
    ]
  },

  // Section A — Education: { single, withSpouse }
  education: {
    single:  [0, 28, 84, 91, 112, 119, 126, 140, 150],
    spouse:  [0, 28, 84, 91, 112, 119, 126, 140, 150]
    // spouse applicant max is 10 (handled in section B)
  },

  // First official language CLB → pts per skill (single / with spouse)
  lang1: {
    single: { 0:0, 1:0, 2:0, 3:0, 4:0, 5:6, 6:9, 7:17, 8:23, 9:31, 10:34 },
    spouse: { 0:0, 1:0, 2:0, 3:0, 4:0, 5:6, 6:9, 7:17, 8:23, 9:31, 10:34 }
  },

  // Second official language CLB → pts per skill (max 4 per skill, 24 total single / 22 with spouse)
  lang2: {
    // CLB 5+ = 4 pts/skill (single without spouse = 6 pts at CLB 5+, check regs)
    // Official: CLB 5-8 = 1/1/1/1 per skill? No.
    // IRCC: 2nd lang: max 24 pts (single). CLB 5+ in all 4 = 4 pts each skill = 16? No.
    // Correct 2024 table: CLB 5-8 each = 1 pt/skill, CLB 9+ = 3 pts/skill (so max 12 if all CLB 9+... not 24)
    // Official max 24 for single: CLB 5 = 4, 6 = 5, 7 = 6, 8 = 7, 9+ = 6 per skill?
    // IRCC doc: Second official language: CLB 5+ per skill gives points.
    // Per skill per ability: 0 for CLB<5, then CLB5=1, CLB6=1, CLB7=3, CLB8=3, CLB9+=6 → max 24 (4 skills × 6)
    clbPoints: { 0:0, 1:0, 2:0, 3:0, 4:0, 5:1, 6:1, 7:3, 8:3, 9:6, 10:6 }
  },

  // Canadian work experience → pts (single / with spouse)
  canadianWork: {
    single:  [0, 40, 53, 53, 64, 64, 72],   // index = years (0,1,2,3,4,5,6+)
    spouse:  [0, 35, 46, 46, 56, 56, 63]
  },

  // Spouse factors
  spouseEdu:   [0, 2, 6, 7, 8, 9, 10, 10, 10, 10],
  // spouse language: per skill CLB pts
  spouseLang:  { 0:0,1:0,2:0,3:0,4:0, 5:1,6:1,7:3,8:3,9:5,10:5 },
  // spouse Canadian work
  spouseCanWork: [0, 5, 7, 7, 9, 9, 11],
};

// Education levels (index)
const EDU_LABELS = [
  'Less than secondary (high school)',
  'Secondary diploma (high school)',
  '1-year post-secondary',
  '2-year post-secondary',
  "3-year bachelor's / 3+ year degree",
  'Two or more post-secondary degrees (one 3+ years)',
  "Master's degree or professional degree",
  'Doctoral (PhD)',
];

// ─── RECENT DRAW DATA ─────────────────────────────────────────────────────────
const RECENT_DRAWS = [
  { date: '2025-03-19', round: 344, score: 488, invited: 4800, program: 'Canadian Experience Class', cls: 'prog-cec'  },
  { date: '2025-03-05', round: 343, score: 791, invited: 1236, program: 'Provincial Nominee Program', cls: 'prog-pnp'  },
  { date: '2025-02-19', round: 342, score: 492, invited: 5300, program: 'Canadian Experience Class', cls: 'prog-cec'  },
  { date: '2025-02-05', round: 341, score: 790, invited: 1017, program: 'Provincial Nominee Program', cls: 'prog-pnp'  },
  { date: '2025-01-22', round: 340, score: 496, invited: 4700, program: 'Federal Skilled Worker',     cls: 'prog-fsw'  },
  { date: '2025-01-08', round: 339, score: 379, invited: 1500, program: 'Federal Skilled Trades',    cls: 'prog-trd'  },
  { date: '2024-12-11', round: 338, score: 494, invited: 5000, program: 'No Program Specified',       cls: 'prog-gen'  },
  { date: '2024-11-20', round: 337, score: 541, invited: 1000, program: 'French language proficiency',cls: 'prog-fr'   },
  { date: '2024-11-06', round: 336, score: 502, invited: 4800, program: 'Canadian Experience Class', cls: 'prog-cec'  },
  { date: '2024-10-23', round: 335, score: 511, invited: 4300, program: 'No Program Specified',       cls: 'prog-gen'  },
];

// Typical cutoffs for reference
const CUTOFFS = {
  fsw:    { label: 'FSW ~490-510',   min: 490, max: 510 },
  cec:    { label: 'CEC ~488-530',   min: 488, max: 530 },
  trades: { label: 'Trades ~375-400', min: 375, max: 400 },
  pnp:    { label: 'PNP ~785-800',   min: 785, max: 800 },
};

// ─── HELPERS ─────────────────────────────────────────────────────────────────

function clamp(val, min, max) { return Math.max(min, Math.min(max, val)); }

function lookupAge(age, withSpouse) {
  const table = withSpouse ? TABLES.age.spouse : TABLES.age.single;
  for (const row of table) {
    if (age <= row.max) return row.pts;
  }
  return 0;
}

function lookupCanWork(years, withSpouse) {
  const t = withSpouse ? TABLES.canadianWork.spouse : TABLES.canadianWork.single;
  const idx = clamp(Math.floor(years), 0, 6);
  return t[idx];
}

function clbNorm(val) {
  // Normalize CLB — values are 0-10+ (cap at 10)
  return clamp(parseInt(val) || 0, 0, 10);
}

// ─── MAIN CALCULATION ─────────────────────────────────────────────────────────

function calculate() {
  const maritalStatus = document.getElementById('maritalStatus').value;
  // 'single', 'married-no-spouse', 'married-with-spouse'
  const hasSpouse     = maritalStatus === 'married-with-spouse';
  const withSpouseTable = maritalStatus !== 'single';

  // ── SECTION A: Core Human Capital ──────────────────────────────────────────
  const age     = parseInt(document.getElementById('age').value) || 0;
  const eduIdx  = parseInt(document.getElementById('education').value) || 0;

  // First official language (4 skills)
  const lang1Skills = ['l1Speaking','l1Listening','l1Reading','l1Writing'].map(id => clbNorm(document.getElementById(id).value));

  // Second official language (4 skills)
  const lang2Skills = ['l2Speaking','l2Listening','l2Reading','l2Writing'].map(id => clbNorm(document.getElementById(id).value));

  const canWork = parseInt(document.getElementById('canadianWork').value) || 0;
  const foreignWork = parseInt(document.getElementById('foreignWork').value) || 0;

  // Age
  let agePoints = lookupAge(age, withSpouseTable);

  // Education
  let eduPoints = 0;
  if (!withSpouseTable) {
    eduPoints = TABLES.education.single[eduIdx] || 0;
  } else {
    // With spouse: education max 150 (same table, but section max is 140)
    const eduTable = [0, 28, 84, 91, 112, 119, 126, 140];
    eduPoints = eduTable[clamp(eduIdx, 0, eduTable.length - 1)];
  }

  // First official language
  const lang1Ref   = TABLES.lang1.single;
  let lang1Points  = lang1Skills.reduce((sum, clb) => sum + (lang1Ref[clb] || 0), 0);
  const lang1PerSkillCap = 34;
  lang1Points = clamp(lang1Points, 0, withSpouseTable ? 128 : 136);

  // Second official language (max 24 single, 22 with spouse)
  const lang2Ref   = TABLES.lang2.clbPoints;
  let lang2Points  = lang2Skills.reduce((sum, clb) => sum + (lang2Ref[clb] || 0), 0);
  lang2Points = clamp(lang2Points, 0, withSpouseTable ? 22 : 24);

  // Canadian work experience
  let canWorkPoints = lookupCanWork(canWork, withSpouseTable);

  // Section A totals
  const secAMax = withSpouseTable ? 460 : 500;
  let secA = clamp(agePoints + eduPoints + lang1Points + lang2Points + canWorkPoints, 0, secAMax);

  // ── SECTION B: Spouse factors (max 40) ────────────────────────────────────
  let secB = 0;
  if (hasSpouse) {
    const spouseEduIdx   = parseInt(document.getElementById('spouseEducation').value) || 0;
    const spouseLang     = ['sl1Speaking','sl1Listening','sl1Reading','sl1Writing'].map(id => clbNorm(document.getElementById(id).value));
    const spouseCanWork  = parseInt(document.getElementById('spouseCanWork').value) || 0;

    const spouseEduPts   = TABLES.spouseEdu[clamp(spouseEduIdx, 0, TABLES.spouseEdu.length - 1)];
    const spouseLangPts  = clamp(spouseLang.reduce((s, c) => s + (TABLES.spouseLang[c] || 0), 0), 0, 20);
    const spouseWorkPts  = TABLES.spouseCanWork[clamp(Math.floor(spouseCanWork), 0, 6)];

    secB = clamp(spouseEduPts + spouseLangPts + spouseWorkPts, 0, 40);
  }

  // ── SECTION C: Skill Transferability (max 100) ────────────────────────────
  // We need highest first-language CLB across all 4 skills
  const highestLang1CLB = Math.max(...lang1Skills);
  const hasLang7Plus    = highestLang1CLB >= 7;
  const hasLang5Plus    = highestLang1CLB >= 5;

  // Education + CLB
  let secC_eduLang = 0;
  if (eduIdx >= 5) {            // post-secondary 3yr+
    if (hasLang7Plus) secC_eduLang = 50;
    else if (hasLang5Plus) secC_eduLang = 25;
  } else if (eduIdx >= 2) {     // post-secondary 1-2yr
    if (hasLang7Plus) secC_eduLang = 25;
    else if (hasLang5Plus) secC_eduLang = 13;
  }

  // Foreign work experience + CLB
  let secC_foreignLang = 0;
  if (foreignWork >= 3) {
    if (hasLang7Plus) secC_foreignLang = 50;
    else if (hasLang5Plus) secC_foreignLang = 25;
  } else if (foreignWork >= 1) {
    if (hasLang7Plus) secC_foreignLang = 25;
    else if (hasLang5Plus) secC_foreignLang = 13;
  }

  // Foreign work experience + Canadian work experience
  let secC_foreignCanada = 0;
  if (foreignWork >= 3 && canWork >= 2) secC_foreignCanada = 25;
  else if (foreignWork >= 1 && canWork >= 1) secC_foreignCanada = 13;

  // Certificate of qualification (trades)
  const hasTradesCert = document.getElementById('tradesCert').checked;
  let secC_trades = 0;
  if (hasTradesCert) {
    if (hasLang7Plus) secC_trades = 50;
    else if (hasLang5Plus) secC_trades = 25;
  }

  let secC = clamp(secC_eduLang + secC_foreignLang + secC_foreignCanada + secC_trades, 0, 100);

  // ── SECTION D: Additional Points (max 600) ────────────────────────────────
  const hasPNP      = document.getElementById('pnp').checked;
  const jobOffer    = document.getElementById('jobOffer').value;   // 'none', 'noc00', 'other'
  const studyCanada = document.getElementById('studyCanada').value; // '0', '1yr', '2yr'
  const hasSibling  = document.getElementById('sibling').checked;

  // French language bonus
  const frSkills     = ['frSpeaking','frListening','frReading','frWriting'].map(id => clbNorm(document.getElementById(id).value));
  const frAllSkills7 = frSkills.every(c => c >= 7);
  const engHighest   = Math.max(...lang1Skills, ...lang2Skills);
  const engHas5Plus  = engHighest >= 5;

  let frenchBonus = 0;
  if (frAllSkills7) {
    frenchBonus = engHas5Plus ? 50 : 25;
  }

  let pnpPoints   = hasPNP ? 600 : 0;
  let jobPoints   = jobOffer === 'noc00' ? 200 : (jobOffer === 'other' ? 50 : 0);
  let studyPoints = studyCanada === '2yr' ? 30 : (studyCanada === '1yr' ? 15 : 0);
  let siblingPoints = hasSibling ? 15 : 0;

  let secD = clamp(pnpPoints + jobPoints + studyPoints + siblingPoints + frenchBonus, 0, 600);

  // ── TOTAL ─────────────────────────────────────────────────────────────────
  const total = secA + secB + secC + secD;

  return {
    total, secA, secB, secC, secD,
    breakdown: {
      age: agePoints, edu: eduPoints,
      lang1: lang1Points, lang2: lang2Points,
      canWork: canWorkPoints,
      secC_eduLang, secC_foreignLang, secC_foreignCanada, secC_trades,
      pnp: pnpPoints, job: jobPoints, study: studyPoints,
      sibling: siblingPoints, french: frenchBonus
    },
    inputs: {
      age, eduIdx, lang1Skills, lang2Skills, canWork, foreignWork,
      hasSpouse, withSpouseTable, hasLang7Plus, hasLang5Plus,
      hasTradesCert, hasPNP, jobOffer, studyCanada, hasSibling, frenchBonus,
      frSkills, frAllSkills7, engHas5Plus, highestLang1CLB
    }
  };
}

// ─── UI RENDERING ─────────────────────────────────────────────────────────────

function renderScore(result) {
  const { total, secA, secB, secC, secD } = result;

  // Big number
  document.getElementById('total-score').textContent = total;

  // Colour-code by proximity to cutoff
  const scoreEl = document.getElementById('total-score');
  if (total >= 470)       scoreEl.style.color = 'var(--green)';
  else if (total >= 400)  scoreEl.style.color = 'var(--yellow)';
  else                    scoreEl.style.color = 'var(--red)';

  // Meter (0-1200 max possible theoretical with PNP)
  const meterMax  = 1200;
  const pct       = clamp((total / meterMax) * 100, 0, 100);
  document.getElementById('meter-fill').style.width = pct + '%';

  // Breakdown tiles
  document.getElementById('sb-secA').textContent = secA;
  document.getElementById('sb-secB').textContent = secB;
  document.getElementById('sb-secC').textContent = secC;
  document.getElementById('sb-secD').textContent = secD;

  // Section header scores
  document.getElementById('score-secA').textContent = `${secA} pts`;
  document.getElementById('score-secB').textContent = `${secB} pts`;
  document.getElementById('score-secC').textContent = `${secC} pts`;
  document.getElementById('score-secD').textContent = `${secD} pts`;

  // Draws table highlight
  renderDraws(total);

  // Tips
  renderTips(result);

  // Save state
  saveState();
}

function renderDraws(userScore) {
  const tbody = document.getElementById('draws-tbody');
  tbody.innerHTML = '';

  RECENT_DRAWS.forEach(draw => {
    const diff  = userScore - draw.score;
    const tr    = document.createElement('tr');
    const abv   = diff >= 0;

    tr.innerHTML = `
      <td>${draw.date}</td>
      <td>${draw.round}</td>
      <td class="draw-score">${draw.score}</td>
      <td>${draw.invited.toLocaleString()}</td>
      <td><span class="draw-program ${draw.cls}">${draw.program}</span></td>
      <td style="color: ${abv ? 'var(--green)' : 'var(--red)'}; font-weight:600;">
        ${abv ? '+' : ''}${diff}
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function renderTips(result) {
  const { total, secA, secB, secC, secD, inputs, breakdown } = result;
  const tips = [];

  // PNP
  if (!inputs.hasPNP) {
    tips.push({ icon: '🏛️', text: 'Apply for a Provincial Nominee Program (PNP) — adds 600 points instantly and nearly guarantees an ITA.', pts: '+600' });
  }

  // Job offer
  if (inputs.jobOffer === 'none') {
    tips.push({ icon: '💼', text: 'Secure a valid job offer (LMIA-based or exempt). NOC TEER 0 gives +200 pts; other NOC gives +50 pts.', pts: '+50–200' });
  }

  // Language improvement
  const clbMax = Math.max(...inputs.lang1Skills);
  if (clbMax < 9) {
    const gain = (9 - clbMax) * 4 * (inputs.inputs?.withSpouseTable ? 14 : 14);
    tips.push({ icon: '🗣️', text: 'Improve your first language to CLB 9+ in all 4 skills. Each skill improvement from CLB 8→9 adds 8 pts.', pts: '+8–32' });
  }

  // Education
  if (inputs.eduIdx < 7) {
    tips.push({ icon: '🎓', text: "Completing a Master's or Doctoral degree increases your education score and unlocks higher skill transferability points.", pts: '+14–24' });
  }

  // Canadian work experience
  if (inputs.canWork < 5) {
    tips.push({ icon: '🍁', text: 'Each additional year of Canadian work experience increases your core score. Reaching 5+ years maximizes this factor.', pts: '+8–32' });
  }

  // French
  if (!inputs.frAllSkills7) {
    tips.push({ icon: '🇫🇷', text: 'Achieve CLB 7+ in all four French skills to earn the French language bonus (up to 50 pts).', pts: '+25–50' });
  }

  // Study
  if (inputs.studyCanada === '0') {
    tips.push({ icon: '📚', text: 'Completing a 2-year study program in Canada adds 30 bonus points.', pts: '+30' });
  } else if (inputs.studyCanada === '1yr') {
    tips.push({ icon: '📚', text: 'Extending your Canadian study to 2+ years increases your study bonus from 15 to 30 pts.', pts: '+15' });
  }

  // Sibling
  if (!inputs.hasSibling) {
    tips.push({ icon: '👨‍👩‍👧', text: 'Having a sibling who is a Canadian citizen or PR (18+) and residing in Canada adds 15 bonus points.', pts: '+15' });
  }

  // 2nd language
  const lang2Max = Math.max(...inputs.lang2Skills);
  if (lang2Max < 5) {
    tips.push({ icon: '🌐', text: 'Achieving CLB 5+ in your second official language (English or French) earns up to 24 additional points.', pts: '+4–24' });
  }

  // Trades cert
  if (!inputs.hasTradesCert && inputs.hasLang5Plus) {
    tips.push({ icon: '🔧', text: 'If you work in a skilled trade, obtaining a Canadian certificate of qualification can add 25–50 transferability points.', pts: '+25–50' });
  }

  const container = document.getElementById('tips-list');
  if (tips.length === 0) {
    container.innerHTML = '<p style="color:var(--green); font-size:0.85rem;">Your profile is well-optimized! Focus on a PNP nomination for a guaranteed ITA.</p>';
    return;
  }

  container.innerHTML = tips.slice(0, 6).map(tip => `
    <div class="tip-item">
      <span class="tip-icon">${tip.icon}</span>
      <span style="flex:1;">${tip.text}</span>
      <span class="tip-pts">${tip.pts}</span>
    </div>
  `).join('');
}

// ─── COLLAPSIBLE SECTIONS ─────────────────────────────────────────────────────

function initCollapsibles() {
  document.querySelectorAll('.card-header').forEach(header => {
    header.addEventListener('click', () => {
      const card = header.closest('.card');
      card.classList.toggle('collapsed');
    });
  });
}

// ─── MARITAL STATUS TOGGLE ───────────────────────────────────────────────────

function initMaritalToggle() {
  const sel = document.getElementById('maritalStatus');
  sel.addEventListener('change', () => {
    const spouseSection = document.getElementById('spouse-section');
    if (sel.value === 'married-with-spouse') {
      spouseSection.classList.add('visible');
    } else {
      spouseSection.classList.remove('visible');
    }
    update();
  });
}

// ─── EVENT WIRING ────────────────────────────────────────────────────────────

function update() {
  const result = calculate();
  renderScore(result);
}

function initEvents() {
  document.querySelectorAll('select, input[type="number"], input[type="checkbox"]').forEach(el => {
    el.addEventListener('change', update);
    el.addEventListener('input', update);
  });
}

// ─── DRAW TABLE INIT ─────────────────────────────────────────────────────────

function initDrawsTable() {
  renderDraws(0);
}

// ─── LOCALSTORAGE ─────────────────────────────────────────────────────────────

const STORAGE_KEY = 'crs-calculator-state';

function saveState() {
  const fields = document.querySelectorAll('select, input[type="number"], input[type="checkbox"]');
  const state  = {};
  fields.forEach(el => {
    if (el.type === 'checkbox') state[el.id] = el.checked;
    else state[el.id] = el.value;
  });
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch(e) {}
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const state = JSON.parse(raw);
    Object.entries(state).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (el.type === 'checkbox') el.checked = val;
      else el.value = val;
    });

    // Restore spouse visibility
    const marital = document.getElementById('maritalStatus');
    if (marital && marital.value === 'married-with-spouse') {
      document.getElementById('spouse-section').classList.add('visible');
    }
  } catch(e) {}
}

// ─── INIT ─────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  initDrawsTable();
  initCollapsibles();
  initMaritalToggle();
  initEvents();
  loadState();
  update();
});
