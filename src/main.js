// 부트스트랩 + 렌더 루프
import { Game } from './game.js';
import { SceneView } from './render/scene.js';
import { Interaction } from './interaction.js';

const canvas = document.getElementById('scene');
const game = new Game();
const view = new SceneView(canvas);
view.syncPieces(game.board);
const interaction = new Interaction(canvas, game, view);

// 디버그 핸들 (개발용)
if (import.meta.env.DEV) {
  window.__mobius = { game, view, interaction };
}

view.render(); // 첫 프레임 즉시 (백그라운드 탭에서도 화면 확보)

function loop() {
  requestAnimationFrame(loop);
  view.render();
}
loop();
