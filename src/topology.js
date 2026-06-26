// 뫼비우스 위상(topology) 코어 — 장기판 버전
// 격자: file f ∈ [0..4] (폭 5, 원래 장기판 9의 절반), rank r ∈ [0..9] (둘레 방향, 루프)
// 둘레 방향에 half-twist 1회: rank 9 → 0 이음새(seam)를 넘을 때 file이 뒤집힘(f → 4-f).

export const FILES = 9;
export const RANKS = 18;

export const key = (f, r) => `${f},${r}`;
export const inBounds = (f, r) => f >= 0 && f < FILES && r >= 0 && r < RANKS;

// rank를 0..RANKS-1로 감으며 seam 통과 횟수의 홀짝에 따라 file을 뒤집는다.
// 한 칸 점프(마·상·졸·궁)용. |dr| < RANKS 일 때 정확.
export function offset(f, r, df, dr) {
  let nr = r + dr;
  let nf = f + df;
  let crossings = 0;
  while (nr > RANKS - 1) { nr -= RANKS; crossings++; }
  while (nr < 0) { nr += RANKS; crossings++; }
  if (crossings % 2 === 1) nf = FILES - 1 - nf;
  if (nf < 0 || nf > FILES - 1) return null;
  return { f: nf, r: nr };
}

// 한 칸씩 진행하며 seam 통과 시 file 위치/진행방향을 반전. (룩·포의 직선 경로용)
// 시작칸 복귀 또는 폭 가장자리에서 정지. 점유 여부와 무관하게 "경로 칸들"을 순서대로 반환.
export function pathCells(f0, r0, df, dr, maxSteps = RANKS) {
  const out = [];
  let f = f0, r = r0, fdir = df;
  for (let i = 0; i < maxSteps; i++) {
    let nr = r + dr;
    let nf = f + fdir;
    let crossed = false;
    if (nr > RANKS - 1) { nr -= RANKS; crossed = true; }
    else if (nr < 0) { nr += RANKS; crossed = true; }
    if (crossed) { nf = FILES - 1 - nf; fdir = -fdir; }
    if (nf < 0 || nf > FILES - 1) break;
    if (nf === f0 && nr === r0) break;
    out.push({ f: nf, r: nr });
    f = nf; r = nr;
  }
  return out;
}
