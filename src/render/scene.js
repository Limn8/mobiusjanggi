// Three.js 씬: 부드러운 띠 + 격자선 + 궁성 + 장기 알, 교차점 기반 피킹
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FILES, RANKS, key } from '../topology.js';
import {
  buildBandGeometry, buildBandTexture,
  pointTransform, allPointData, R,
} from './mobiusGeometry.js';
import { makePiece, setPieceHighlight } from './pieces.js';
import { PALACE_DIAG_LINES } from '../board.js';

const WOOD = 0xcBA46a;
const GRID = 0x5a3d1f;
const PALACE_COL = 0x8a5a22;
const MOVE_COL = 0x3a86d6;
const CAPTURE_COL = 0xd64c3a;

export class SceneView {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c1018);

    this.camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 200);
    this.camera.position.set(0, -R * 2.6, R * 2.4);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = R * 0.7;
    this.controls.maxDistance = R * 5;

    this._initLights();
    this._initBoard();

    this.pointData = allPointData(0.13);
    this.pieceMeshes = new Map();
    this.markers = [];     // 이동 표시 마커
    this.selectedKey = null;

    window.addEventListener('resize', () => this._onResize());
  }

  _initLights() {
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const d1 = new THREE.DirectionalLight(0xffffff, 1.0);
    d1.position.set(6, -10, 16);
    this.scene.add(d1);
    const d2 = new THREE.DirectionalLight(0xaecbff, 0.45);
    d2.position.set(-8, 9, 6);
    this.scene.add(d2);
  }

  _initBoard() {
    // 띠 본체 — 격자·궁성선을 표면 텍스처로 베이크(양면 표시)
    this.bandGeo = buildBandGeometry();
    this.bandTex = buildBandTexture(PALACE_DIAG_LINES);
    const bandMat = new THREE.MeshStandardMaterial({
      map: this.bandTex, color: 0xffffff,
      roughness: 0.82, metalness: 0.02, side: THREE.DoubleSide,
    });
    this.band = new THREE.Mesh(this.bandGeo, bandMat);
    this.scene.add(this.band);
  }

  syncPieces(board) {
    for (const g of this.pieceMeshes.values()) this.scene.remove(g);
    this.pieceMeshes.clear();
    for (const { f, r, piece } of board.entries()) {
      const g = makePiece(piece.type, piece.color);
      // 자기 면의 법선 방향으로 띄움 → 반대 면에선 불투명 띠에 가려져 안 보임
      const t = pointTransform(f, r, 0.13);
      g.position.copy(t.position);
      g.quaternion.copy(t.quaternion);
      this.scene.add(g);
      this.pieceMeshes.set(key(f, r), g);
    }
  }

  setSelected(f, r) {
    this.clearSelected();
    if (f == null) return;
    this.selectedKey = key(f, r);
    const g = this.pieceMeshes.get(this.selectedKey);
    if (g) setPieceHighlight(g, true);
  }

  clearSelected() {
    if (this.selectedKey) {
      const g = this.pieceMeshes.get(this.selectedKey);
      if (g) setPieceHighlight(g, false);
    }
    this.selectedKey = null;
  }

  showMoveHints(moves) {
    this.clearMoveHints();
    for (const m of moves) {
      // 자기 면 위로 띄움(반대 면에선 띠에 가려짐)
      const t = pointTransform(m.f, m.r, 0.17);
      const col = m.capture ? CAPTURE_COL : MOVE_COL;
      const geo = m.capture
        ? new THREE.TorusGeometry(0.3, 0.07, 10, 24)
        : new THREE.SphereGeometry(0.14, 14, 12);
      const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95, side: THREE.DoubleSide });
      const mk = new THREE.Mesh(geo, mat);
      mk.position.copy(t.position);
      mk.quaternion.copy(t.quaternion);
      this.scene.add(mk);
      this.markers.push(mk);
    }
  }

  clearMoveHints() {
    for (const mk of this.markers) { this.scene.remove(mk); mk.geometry.dispose(); }
    this.markers = [];
  }

  // 화면 클릭 → 띠 표면 레이캐스트 후, 카메라가 보는 면의 최근접 교차점
  pickPoint(ndc) {
    if (!this._ray) this._ray = new THREE.Raycaster();
    this._ray.setFromCamera(ndc, this.camera);
    const hits = this._ray.intersectObject(this.band, false);
    if (!hits.length) return null;
    const p = hits[0].point;
    const cam = this.camera.position;
    if (!this._v) this._v = new THREE.Vector3();
    let best = null, bestD = Infinity;
    for (const pd of this.pointData) {
      // 카메라 반대 면(법선이 카메라 반대쪽)은 제외 → 동전 양면 중 보이는 면만
      if (this._v.subVectors(cam, pd.pos).dot(pd.normal) <= 0) continue;
      const d = pd.pos.distanceToSquared(p);
      if (d < bestD) { bestD = d; best = pd; }
    }
    if (!best || bestD > 2.0) return null;
    return { f: best.f, r: best.r };
  }

  _onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  render() {
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
