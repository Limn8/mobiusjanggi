// 보드 상태 + 초기 배치 (뫼비우스 장기, 폭9 · 둘레18 · 궁 중심 점대칭 풀세트)
import { FILES, RANKS, key } from './topology.js';

// 9x9의 양면 = 둘레18. 각 진영 7행 + 양쪽 2칸 간격.
//   White 중심 r3(r0-6), 간격 r7·r8, Black 중심 r12(r9-15), 간격 r16·r17(=이음새).
//   seam(half-twist) = rank17 | rank0 사이.
//
// 한 진영 대형 (궁 중심 ±행, 폭9 열0-8) — 사용자 지정:
//   r-3: 卒 · 卒 · 卒 · 卒 · 卒
//   r-2: · 包 · · · · · · ·
//   r-1: · · · · · · · · ·
//   r 0: 車 象 馬 士 宮 士 象 馬 車   (상/마 날개 커스텀, 궁성 3×3 = 열3-5)
//   r+1: · · · · · · · · ·
//   r+2: · · · · · · · 包 ·
//   r+3: 卒 · 卒 · 卒 · 卒 · 卒
// (포는 궁 중심 점대칭: (1,-2)와 (7,+2))

export const WHITE_CENTER = 3;
export const BLACK_CENTER = 12;

export const PALACE = {
  white: { cols: [3, 4, 5], ranks: [2, 3, 4], center: { f: 4, r: 3 } },
  black: { cols: [3, 4, 5], ranks: [11, 12, 13], center: { f: 4, r: 12 } },
};

export const PALACE_DIAG_LINES = {
  white: [
    [{ f: 3, r: 2 }, { f: 4, r: 3 }, { f: 5, r: 4 }],
    [{ f: 5, r: 2 }, { f: 4, r: 3 }, { f: 3, r: 4 }],
  ],
  black: [
    [{ f: 3, r: 11 }, { f: 4, r: 12 }, { f: 5, r: 13 }],
    [{ f: 5, r: 11 }, { f: 4, r: 12 }, { f: 3, r: 13 }],
  ],
};

export const SEAM_RANKS = [17, 0];

// 상/마 날개 커스텀 4종: 좌날개(열1,2) × 우날개(열6,7), 각 象馬 또는 馬象
export const WING_ARRANGEMENTS = {
  sangma_sangma: { left: ['elephant', 'horse'], right: ['elephant', 'horse'] }, // 象馬/象馬 (기본)
  masang_sangma: { left: ['horse', 'elephant'], right: ['elephant', 'horse'] }, // 馬象/象馬
  sangma_masang: { left: ['elephant', 'horse'], right: ['horse', 'elephant'] }, // 象馬/馬象
  masang_masang: { left: ['horse', 'elephant'], right: ['horse', 'elephant'] }, // 馬象/馬象
};

const makePiece = (() => {
  let id = 0;
  return (type, color) => ({ id: ++id, type, color, hasMoved: false });
})();

// dir: White=+1, Black=-1 (Black은 r7~8 전선 기준 반사 → 차-차·포-포 정렬)
function placeArmy(b, color, center, arr, dir) {
  const c = center;
  const at = (off) => c + dir * off;
  const wing = WING_ARRANGEMENTS[arr] || WING_ARRANGEMENTS.sangma_sangma;

  // 본진(궁성 줄): 차 마/상 사 궁 사 상/마 차
  b.set(0, c, makePiece('chariot', color));
  b.set(8, c, makePiece('chariot', color));
  b.set(1, c, makePiece(wing.left[0], color));
  b.set(2, c, makePiece(wing.left[1], color));
  b.set(6, c, makePiece(wing.right[0], color));
  b.set(7, c, makePiece(wing.right[1], color));
  b.set(3, c, makePiece('guard', color));
  b.set(5, c, makePiece('guard', color));
  b.set(4, c, makePiece('general', color));

  // 포 (점대칭): (1, c-2), (7, c+2)
  b.set(1, at(-2), makePiece('cannon', color));
  b.set(7, at(2), makePiece('cannon', color));

  // 졸: c-3, c+3 행 각 5개(열0·2·4·6·8)
  for (const f of [0, 2, 4, 6, 8]) {
    b.set(f, at(-3), makePiece('soldier', color));
    b.set(f, at(3), makePiece('soldier', color));
  }
}

export class Board {
  constructor() {
    this.cells = new Map();
  }

  static initial(setup = {}) {
    const b = new Board();
    placeArmy(b, 'white', WHITE_CENTER, setup.white, +1);
    placeArmy(b, 'black', BLACK_CENTER, setup.black, -1);
    return b;
  }

  at(f, r) {
    if (f < 0 || f >= FILES || r < 0 || r >= RANKS) return null;
    return this.cells.get(key(f, r)) || null;
  }

  set(f, r, piece) {
    if (piece) this.cells.set(key(f, r), piece);
    else this.cells.delete(key(f, r));
  }

  remove(f, r) {
    const p = this.at(f, r);
    this.cells.delete(key(f, r));
    return p;
  }

  *entries() {
    for (const [k, piece] of this.cells) {
      const [f, r] = k.split(',').map(Number);
      yield { f, r, piece };
    }
  }

  findGeneral(color) {
    for (const { f, r, piece } of this.entries()) {
      if (piece.type === 'general' && piece.color === color) return { f, r };
    }
    return null;
  }
}

export function inPalace(color, f, r) {
  const p = PALACE[color];
  return p.cols.includes(f) && p.ranks.includes(r);
}

export function palaceDiagNeighbors(color, f, r) {
  const out = [];
  for (const line of PALACE_DIAG_LINES[color]) {
    const idx = line.findIndex((p) => p.f === f && p.r === r);
    if (idx === -1) continue;
    if (idx === 1) out.push(line[0], line[2]);
    else out.push(line[1]);
  }
  return out;
}
