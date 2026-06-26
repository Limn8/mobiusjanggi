// 장기 말별 합법수 생성 (정통 이동, 궁 포획 승리)
import { offset, pathCells, key, FILES, RANKS } from './topology.js';
import {
  inPalace, palaceDiagNeighbors, PALACE_DIAG_LINES,
} from './board.js';

const ORTHO = [[0, 1], [0, -1], [1, 0], [-1, 0]];

// move: { f, r, capture }
export function generateMoves(board, f, r) {
  const piece = board.at(f, r);
  if (!piece) return [];
  let moves;
  switch (piece.type) {
    case 'chariot': moves = chariotMoves(board, f, r, piece); break;
    case 'cannon': moves = cannonMoves(board, f, r, piece); break;
    case 'horse': moves = horseMoves(board, f, r, piece); break;
    case 'elephant': moves = elephantMoves(board, f, r, piece); break;
    case 'soldier': moves = soldierMoves(board, f, r, piece); break;
    case 'general':
    case 'guard': moves = palaceStep(board, f, r, piece); break;
    default: moves = [];
  }
  return dedupe(moves);
}

function dedupe(moves) {
  const seen = new Set();
  return moves.filter((m) => {
    const k = key(m.f, m.r);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

const add = (out, board, f, r, color) => {
  const occ = board.at(f, r);
  if (occ && occ.color === color) return false; // 아군 → 막힘
  out.push({ f, r, capture: !!occ });
  return !occ; // 빈 칸이면 계속 진행 가능
};

// ── 차(車): 직선 슬라이딩 + 궁성 대각 슬라이딩 ──────────────────────
function chariotMoves(board, f, r, piece) {
  const out = [];
  for (const [df, dr] of ORTHO) {
    for (const c of pathCells(f, r, df, dr)) {
      if (!add(out, board, c.f, c.r, piece.color)) break;
    }
  }
  // 궁성 대각: 현재 점이 대각 라인 위면 그 라인을 따라 슬라이드
  for (const line of PALACE_DIAG_LINES[piece.color]) {
    const idx = line.findIndex((p) => p.f === f && p.r === r);
    if (idx === -1) continue;
    for (const dir of [1, -1]) {
      for (let i = idx + dir; i >= 0 && i < line.length; i += dir) {
        if (!add(out, board, line[i].f, line[i].r, piece.color)) break;
      }
    }
  }
  return out;
}

// ── 포(包): 직선으로 정확히 한 개의 포대(screen, 포 제외)를 넘는다 ─────
function cannonMoves(board, f, r, piece) {
  const out = [];
  const tryLine = (cells) => {
    let screen = false;
    for (const c of cells) {
      const occ = board.at(c.f, c.r);
      if (!screen) {
        if (occ) {
          if (occ.type === 'cannon') break; // 포는 포대가 될 수 없음
          screen = true;
        }
      } else {
        if (!occ) {
          out.push({ f: c.f, r: c.r, capture: false });
        } else {
          if (occ.type !== 'cannon' && occ.color !== piece.color) {
            out.push({ f: c.f, r: c.r, capture: true }); // 포는 못 잡음
          }
          break;
        }
      }
    }
  };
  for (const [df, dr] of ORTHO) tryLine(pathCells(f, r, df, dr));
  // 궁성 대각 포 넘기 (코너→중앙(포대)→반대 코너)
  for (const line of PALACE_DIAG_LINES[piece.color]) {
    const idx = line.findIndex((p) => p.f === f && p.r === r);
    if (idx === 0) tryLine([line[1], line[2]]);
    else if (idx === 2) tryLine([line[1], line[0]]);
  }
  return out;
}

// ── 마(馬): 다리(첫 직선칸)가 비어야 점프 ───────────────────────────
const HORSE = [
  { leg: [0, 1], t: [1, 2] }, { leg: [0, 1], t: [-1, 2] },
  { leg: [0, -1], t: [1, -2] }, { leg: [0, -1], t: [-1, -2] },
  { leg: [1, 0], t: [2, 1] }, { leg: [1, 0], t: [2, -1] },
  { leg: [-1, 0], t: [-2, 1] }, { leg: [-1, 0], t: [-2, -1] },
];
function horseMoves(board, f, r, piece) {
  const out = [];
  for (const m of HORSE) {
    const leg = offset(f, r, m.leg[0], m.leg[1]);
    if (!leg || board.at(leg.f, leg.r)) continue; // 다리 막힘
    const t = offset(f, r, m.t[0], m.t[1]);
    if (!t) continue;
    const occ = board.at(t.f, t.r);
    if (occ && occ.color === piece.color) continue;
    out.push({ f: t.f, r: t.r, capture: !!occ });
  }
  return out;
}

// ── 상(象): 다리 2개(직선칸 + 첫 대각칸)가 비어야 점프 ──────────────
const ELEPHANT = [
  { legs: [[0, 1], [1, 2]], t: [2, 3] }, { legs: [[0, 1], [-1, 2]], t: [-2, 3] },
  { legs: [[0, -1], [1, -2]], t: [2, -3] }, { legs: [[0, -1], [-1, -2]], t: [-2, -3] },
  { legs: [[1, 0], [2, 1]], t: [3, 2] }, { legs: [[1, 0], [2, -1]], t: [3, -2] },
  { legs: [[-1, 0], [-2, 1]], t: [-3, 2] }, { legs: [[-1, 0], [-2, -1]], t: [-3, -2] },
];
function elephantMoves(board, f, r, piece) {
  const out = [];
  for (const m of ELEPHANT) {
    let blocked = false;
    for (const lg of m.legs) {
      const p = offset(f, r, lg[0], lg[1]);
      if (!p || board.at(p.f, p.r)) { blocked = true; break; }
    }
    if (blocked) continue;
    const t = offset(f, r, m.t[0], m.t[1]);
    if (!t) continue;
    const occ = board.at(t.f, t.r);
    if (occ && occ.color === piece.color) continue;
    out.push({ f: t.f, r: t.r, capture: !!occ });
  }
  return out;
}

// ── 졸(卒): 직교 1칸(앞뒤·좌우) + 적 궁성 안에서는 대각 ───────────────
// 뫼비우스 루프는 양쪽에 전선이 있어 졸은 양 방향으로 전진할 수 있다.
function soldierMoves(board, f, r, piece) {
  const out = [];
  for (const [df, dr] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const t = offset(f, r, df, dr);
    if (t) add(out, board, t.f, t.r, piece.color);
  }
  const enemy = piece.color === 'white' ? 'black' : 'white';
  if (inPalace(enemy, f, r)) {
    for (const n of palaceDiagNeighbors(enemy, f, r)) add(out, board, n.f, n.r, piece.color);
  }
  return out;
}

// ── 궁(宮/將)·사(士): 궁성 안 1칸(직/대각) ─────────────────────────
function palaceStep(board, f, r, piece) {
  const out = [];
  const cand = [];
  for (const [df, dr] of ORTHO) {
    const t = offset(f, r, df, dr);
    if (t) cand.push(t);
  }
  for (const n of palaceDiagNeighbors(piece.color, f, r)) cand.push(n);
  for (const t of cand) {
    if (!inPalace(piece.color, t.f, t.r)) continue; // 궁성 밖 금지
    add(out, board, t.f, t.r, piece.color);
  }
  return out;
}
