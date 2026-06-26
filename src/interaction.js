// 클릭 → 선택/이동, HUD 갱신 (장기)
import * as THREE from 'three';

const SIDE_NAME = { white: '초(楚)', black: '한(漢)' };
const TYPE_NAME = {
  general: '궁', guard: '사', chariot: '차', cannon: '포',
  horse: '마', elephant: '상', soldier: '졸',
};

export class Interaction {
  constructor(canvas, game, view) {
    this.canvas = canvas;
    this.game = game;
    this.view = view;
    this.selected = null;
    this.legal = [];
    this._down = null;

    canvas.addEventListener('pointerdown', (e) => { this._down = { x: e.clientX, y: e.clientY }; });
    canvas.addEventListener('pointerup', (e) => this._onPointerUp(e));
    document.getElementById('reset-btn').addEventListener('click', () => this.startSetup());
    document.getElementById('gameover-reset').addEventListener('click', () => this.startSetup());
    document.querySelectorAll('#setup-overlay [data-arr]').forEach((btn) => {
      btn.addEventListener('click', () => this._chooseArrangement(btn.dataset.arr));
    });

    this.startSetup();
  }

  // 게임 전 마/상 배치 선택 (초 → 한)
  startSetup() {
    this._deselect();
    this.setup = { phase: 'white', white: null, black: null };
    document.getElementById('gameover-overlay').classList.add('hidden');
    document.getElementById('setup-title').textContent = '초(楚) — 상·마 배치 선택';
    document.getElementById('setup-overlay').classList.remove('hidden');
    this.updateHud();
  }

  _chooseArrangement(arr) {
    if (this.setup.phase === 'white') {
      this.setup.white = arr;
      this.setup.phase = 'black';
      document.getElementById('setup-title').textContent = '한(漢) — 상·마 배치 선택';
    } else {
      this.setup.black = arr;
      document.getElementById('setup-overlay').classList.add('hidden');
      this.game.reset({ white: this.setup.white, black: this.setup.black });
      this.view.syncPieces(this.game.board);
      this.updateHud();
    }
  }

  _ndc(e) {
    const rect = this.canvas.getBoundingClientRect();
    return new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
  }

  _onPointerUp(e) {
    if (this._down) {
      const dx = e.clientX - this._down.x;
      const dy = e.clientY - this._down.y;
      if (Math.hypot(dx, dy) > 6) { this._down = null; return; } // 드래그=시점회전
    }
    this._down = null;
    if (this.game.status !== 'playing') return;
    const pt = this.view.pickPoint(this._ndc(e));
    if (!pt) { this._deselect(); return; }
    this._onPointClick(pt.f, pt.r);
  }

  _onPointClick(f, r) {
    if (this.selected) {
      const mv = this.legal.find((m) => m.f === f && m.r === r);
      if (mv) { this._doMove(this.selected, { f, r }); return; }
    }
    const piece = this.game.board.at(f, r);
    if (piece && piece.color === this.game.turn) {
      this.selected = { f, r };
      this.legal = this.game.legalMoves(f, r);
      this.view.setSelected(f, r);
      this.view.showMoveHints(this.legal);
    } else {
      this._deselect();
    }
  }

  _doMove(from, to) {
    const res = this.game.move(from, to);
    this._deselect();
    if (!res.ok) return;
    this.view.syncPieces(this.game.board);
    if (res.win) { this._showGameOver(res.win); this.updateHud(); return; }
    this.updateHud(from, to);
  }

  _deselect() {
    this.selected = null;
    this.legal = [];
    this.view.clearSelected();
    this.view.clearMoveHints();
  }

  _showGameOver(status) {
    const winner = status === 'white_win' ? SIDE_NAME.white : SIDE_NAME.black;
    document.getElementById('gameover-text').textContent = `${winner} 승리! (궁 포획)`;
    document.getElementById('gameover-overlay').classList.remove('hidden');
  }

  updateHud(from, to) {
    const turn = this.game.turn;
    document.getElementById('turn-text').textContent = `${SIDE_NAME[turn]} 차례`;
    document.getElementById('turn-dot').className = 'dot' + (turn === 'black' ? ' black' : '');
    if (from && to && this.game.lastMove) {
      const lm = this.game.lastMove;
      const fmt = (c) => `${c.f}열${c.r}행`;
      document.getElementById('last-move').textContent =
        `직전: ${SIDE_NAME[lm.color]} ${TYPE_NAME[lm.type]} ${fmt(from)}→${fmt(to)}`;
    }
  }
}
