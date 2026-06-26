// 뫼비우스 띠(부드러운 고분할) + 장기판 점/선 매핑
import * as THREE from 'three';
import { FILES, RANKS } from '../topology.js';

// 넓은 띠: 자기 교차 방지를 위해 R > WIDTH/2.
// 동전 양면: 시각 루프는 한 면(9행). rank r(초)와 r+9(한)가 같은 지점 반대 면에 옴.
export const R = 5.6;        // 루프 반지름
export const WIDTH = 7.6;    // 띠 폭 (월드)
export const FACE_RANKS = RANKS / 2; // 한 면당 행 수 (=9)

const TWO_PI = Math.PI * 2;

// uFrac ∈ [0,1] 둘레, vNorm ∈ [-0.5, 0.5] 폭.  half-twist: 단면이 한 바퀴에 π 회전.
export function mobiusPoint(uFrac, vNorm, out = new THREE.Vector3()) {
  const u = uFrac * TWO_PI;
  const w = vNorm * WIDTH;
  const c = Math.cos(u / 2);
  const s = Math.sin(u / 2);
  const rad = R + w * c;
  return out.set(rad * Math.cos(u), rad * Math.sin(u), w * s);
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _du = new THREE.Vector3();
const _dv = new THREE.Vector3();
export function mobiusNormal(uFrac, vNorm, out = new THREE.Vector3()) {
  const e = 1e-3;
  mobiusPoint(uFrac + e, vNorm, _a);
  mobiusPoint(uFrac - e, vNorm, _b);
  _du.subVectors(_a, _b);
  mobiusPoint(uFrac, vNorm + e, _a);
  mobiusPoint(uFrac, vNorm - e, _b);
  _dv.subVectors(_a, _b);
  return out.crossVectors(_du, _dv).normalize();
}

// 점(교차점) 파라미터: 장기 말은 교차점 위에 놓인다.
//   rank r → uFrac = r/RANKS (둘레 등간격, r9→r0 이음새)
//   file f → vNorm = f/(FILES-1) - 0.5 (양 가장자리까지)
// 이중 덮개: rank r 은 r/FACE_RANKS 바퀴 → r 과 r+9 가 같은 지점 반대 면(동전 양면).
export const pointU = (r) => r / FACE_RANKS;
export const pointV = (f) => f / (FILES - 1) - 0.5;

const UP = new THREE.Vector3(0, 1, 0);
export function pointTransform(f, r, lift = 0.13) {
  const uFrac = pointU(r);
  const vNorm = pointV(f);
  const pos = mobiusPoint(uFrac, vNorm);
  const nrm = mobiusNormal(uFrac, vNorm);
  pos.addScaledVector(nrm, lift); // 자기 면의 법선 방향으로 띄움(반대 면에선 띠에 가려짐)
  const quat = new THREE.Quaternion().setFromUnitVectors(UP, nrm);
  return { position: pos, normal: nrm.clone(), quaternion: quat };
}

// 모든 점의 (월드좌표 + 법선) — 피킹 시 카메라가 보는 면 판별용
export function allPointData(lift = 0.13) {
  const arr = [];
  for (let r = 0; r < RANKS; r++)
    for (let f = 0; f < FILES; f++) {
      const t = pointTransform(f, r, lift);
      arr.push({ f, r, pos: t.position, normal: t.normal });
    }
  return arr;
}

// 격자선·궁성선을 띠 표면 텍스처(UV)로 베이크 → 뫼비우스 양면 모두에 표시
export function buildBandTexture(palaceLines) {
  const W = 2048, H = 1024;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  // 나무 바탕
  ctx.fillStyle = '#cBA46a';
  ctx.fillRect(0, 0, W, H);
  const X = (u) => u * W;             // uFrac(둘레) → x
  const Y = (f) => (f / (FILES - 1)) * H; // file → y
  ctx.lineCap = 'round';

  // 격자선
  ctx.strokeStyle = '#5a3d1f';
  ctx.lineWidth = 3;
  // rank 선(고정 r): y 0→1. 한 면(9행)만 그리면 양 면이 공유.
  for (let r = 0; r < FACE_RANKS; r++) {
    const x = X(r / FACE_RANKS);
    ctx.beginPath(); ctx.moveTo(x, Y(0)); ctx.lineTo(x, Y(FILES - 1)); ctx.stroke();
  }
  // file 선(고정 f): x 0→1
  for (let f = 0; f < FILES; f++) {
    const y = Y(f);
    ctx.beginPath(); ctx.moveTo(X(0), y); ctx.lineTo(X(1), y); ctx.stroke();
  }

  // 궁성 대각
  ctx.strokeStyle = '#8a5a22';
  ctx.lineWidth = 4;
  for (const color of Object.keys(palaceLines)) {
    for (const line of palaceLines[color]) {
      const a = line[0], c = line[2];
      ctx.beginPath();
      ctx.moveTo(X((a.r / FACE_RANKS) % 1), Y(a.f));
      ctx.lineTo(X((c.r / FACE_RANKS) % 1), Y(c.f));
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

// 부드러운 띠 본체 (레이캐스트 대상)
export function buildBandGeometry(NU = 240, NV = 32) {
  const geo = new THREE.BufferGeometry();
  const pos = [];
  const uv = [];
  const idx = [];
  const p = new THREE.Vector3();
  for (let i = 0; i <= NU; i++) {
    const uFrac = i / NU;
    for (let j = 0; j <= NV; j++) {
      const vNorm = j / NV - 0.5;
      mobiusPoint(uFrac, vNorm, p);
      pos.push(p.x, p.y, p.z);
      uv.push(uFrac, j / NV);
    }
  }
  const row = NV + 1;
  for (let i = 0; i < NU; i++) {
    for (let j = 0; j < NV; j++) {
      const a = i * row + j;
      const b = (i + 1) * row + j;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// 표면 위 한 점을 살짝 띄운 좌표
function liftedPoint(uFrac, vNorm, lift, out = new THREE.Vector3()) {
  mobiusPoint(uFrac, vNorm, out);
  const n = mobiusNormal(uFrac, vNorm, _a);
  out.addScaledVector(n, lift);
  return out.clone();
}

// 격자선: file 선(둘레 따라) + rank 선(폭 따라). 곡면을 따르도록 잘게 샘플.
export function buildGridSegments(lift = 0.02) {
  const segs = [];
  const SUB = 6;
  // file 선: 고정 f, r 0→RANKS 한 바퀴 (이음새 포함)
  for (let f = 0; f < FILES; f++) {
    const v = pointV(f);
    const pts = [];
    for (let i = 0; i <= RANKS * SUB; i++) {
      pts.push(liftedPoint(i / (RANKS * SUB), v, lift));
    }
    segs.push(pts);
  }
  // rank 선: 고정 r, f 가장자리→가장자리
  for (let r = 0; r < RANKS; r++) {
    const u = pointU(r);
    const pts = [];
    for (let j = 0; j <= (FILES - 1) * SUB; j++) {
      const v = (j / ((FILES - 1) * SUB)) - 0.5;
      pts.push(liftedPoint(u, v, lift));
    }
    segs.push(pts);
  }
  return segs;
}

// 궁성 표시: 대각선(코너-중앙-코너) 라인들
export function buildPalaceSegments(palaceDiagLines, lift = 0.025) {
  const segs = [];
  const SUB = 8;
  for (const color of Object.keys(palaceDiagLines)) {
    for (const line of palaceDiagLines[color]) {
      const a = line[0], c = line[2];
      const ua = pointU(a.r), va = pointV(a.f);
      const uc = pointU(c.r), vc = pointV(c.f);
      const pts = [];
      for (let i = 0; i <= SUB; i++) {
        const t = i / SUB;
        pts.push(liftedPoint(ua + (uc - ua) * t, va + (vc - va) * t, lift));
      }
      segs.push(pts);
    }
  }
  return segs;
}
