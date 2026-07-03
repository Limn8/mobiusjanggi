// 납작한 장기 알 (양면 한자 디스크). 뫼비우스 뒷면으로 넘어가도 양쪽에 글자가 보임.
import * as THREE from 'three';

// 색: White=초(楚, 녹색), Black=한(漢, 적색)
const SIDE = {
  white: { ring: '#1f7a4d', face: '#1d6b44', text: '#eafff2', label: '초' },
  black: { ring: '#b23a2e', face: '#9e3328', text: '#fff0ec', label: '한' },
};

// 말별 한자 (초/한 공통 표기 사용, 졸/병만 구분)
const CHAR = {
  general: { white: '楚', black: '漢' },
  guard: { white: '士', black: '士' },
  chariot: { white: '車', black: '車' },
  cannon: { white: '包', black: '包' },
  horse: { white: '馬', black: '馬' },
  elephant: { white: '象', black: '象' },
  soldier: { white: '卒', black: '兵' },
};

const _texCache = new Map();
function charTexture(type, color) {
  const k = type + '_' + color;
  if (_texCache.has(k)) return _texCache.get(k);
  const s = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const ctx = cv.getContext('2d');
  const side = SIDE[color];

  // 나무 알 바탕
  ctx.fillStyle = '#e8d6a8';
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s / 2 - 4, 0, Math.PI * 2);
  ctx.fill();
  // 테두리 링
  ctx.lineWidth = 14;
  ctx.strokeStyle = side.ring;
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s / 2 - 18, 0, Math.PI * 2);
  ctx.stroke();
  // 한자
  ctx.fillStyle = side.ring;
  ctx.font = 'bold 150px "Malgun Gothic", "Noto Sans CJK KR", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(CHAR[type][color] || '?', s / 2, s / 2 + 8);

  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = 4;
  _texCache.set(k, tex);
  return tex;
}

const DISK_R = 0.34;
const DISK_H = 0.12;

// 정통 장기 알 크기 위계: 궁 > 차·포·마·상 > 사 > 졸
const SIZE = {
  general: 1.2,
  chariot: 1.0, cannon: 1.0, horse: 1.0, elephant: 1.0,
  guard: 0.82,
  soldier: 0.66,
};

export function makePiece(type, color) {
  const g = new THREE.Group();
  const tex = charTexture(type, color);

  // 옆면(테두리)
  const sideMat = new THREE.MeshStandardMaterial({ color: 0xcdb988, roughness: 0.6, side: THREE.DoubleSide });
  const sideMesh = new THREE.Mesh(new THREE.CylinderGeometry(DISK_R, DISK_R, DISK_H, 32, 1, true), sideMat);
  g.add(sideMesh);

  // 윗면/아랫면 (한자 텍스처, 양면)
  const faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, side: THREE.DoubleSide });
  const faceGeo = new THREE.CircleGeometry(DISK_R, 32);
  const top = new THREE.Mesh(faceGeo, faceMat);
  top.rotation.x = -Math.PI / 2;
  top.position.y = DISK_H / 2 + 0.001;
  g.add(top);
  const bot = new THREE.Mesh(faceGeo, faceMat);
  bot.rotation.x = Math.PI / 2;
  bot.position.y = -DISK_H / 2 - 0.001;
  g.add(bot);

  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.scale.setScalar(SIZE[type] ?? 1); // 타입별 크기 위계
  g.userData.highlightMat = sideMat;
  return g;
}

export function setPieceHighlight(group, on) {
  const m = group.userData.highlightMat;
  if (m && m.emissive) m.emissive.setHex(on ? 0x4488ff : 0x000000);
}
