// 게임 상태 머신: 턴 진행, 이동 적용, 승부 판정 (궁 포획 = 승리)
import { Board } from './board.js';
import { generateMoves } from './moves.js';

export class Game {
  constructor() {
    this.reset();
  }

  reset(setup = {}) {
    this.setup = setup;
    this.board = Board.initial(setup);
    this.turn = 'white';        // white=초, black=한
    this.status = 'playing';    // 'playing' | 'white_win' | 'black_win'
    this.lastMove = null;
  }

  legalMoves(f, r) {
    if (this.status !== 'playing') return [];
    const piece = this.board.at(f, r);
    if (!piece || piece.color !== this.turn) return [];
    return generateMoves(this.board, f, r);
  }

  // 반환: { ok, captured, win }
  move(from, to) {
    if (this.status !== 'playing') return { ok: false };
    const piece = this.board.at(from.f, from.r);
    if (!piece || piece.color !== this.turn) return { ok: false };

    const legal = generateMoves(this.board, from.f, from.r);
    if (!legal.some((m) => m.f === to.f && m.r === to.r)) return { ok: false };

    const captured = this.board.remove(to.f, to.r);
    this.board.remove(from.f, from.r);
    piece.hasMoved = true;
    this.board.set(to.f, to.r, piece);
    this.lastMove = { from, to, type: piece.type, color: piece.color };

    if (captured && captured.type === 'general') {
      this.status = this.turn === 'white' ? 'white_win' : 'black_win';
      return { ok: true, captured, win: this.status };
    }

    this.turn = this.turn === 'white' ? 'black' : 'white';
    return { ok: true, captured };
  }
}
