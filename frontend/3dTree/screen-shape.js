// Owner: Role 2, Wei Jie.
// The admin's screen shape for the 3D tree (3D Scene Controls > Screen size, tree3dParameters.screenSize; the server
// checks it: backend/features/parameters/screenSize.js), as the 2D tree's (frontend/tree/tree.js applyScreenShape).
// Auto: the scene fills the window, as it always has. A preset (e.g. the ESG Centre's 7 m x 2 m LED wall) or a
// custom width and height: the tree is framed for that shape, as large as the window allows, centred (scene.js
// updateSize: the camera framed for the shape, its view widened to the whole window, shapeFrame). The 3D scene and
// the page round it (.reserve: the title card, panels, buttons, the credit and the row of new leaves) still fill
// the whole window and follow its edges, so nothing is left black and nothing floats inside the screen, whatever
// its size. Not in the capture mode for the 2D tree's pictures (?capture2d=1), which has its own size.

let shape = null;
let frame = null; // where the shape sits in the window: { x, y, width, height } in pixels, or null
const capturing = new URLSearchParams(location.search).get('capture2d') === '1';

function layout() {
  const width = Number(shape?.width), height = Number(shape?.height);
  const fixed = !capturing && Boolean(shape) && shape.preset !== 'auto' && width > 0 && height > 0;
  document.body.classList.toggle('fixed-shape', fixed);
  if (!fixed) {
    frame = null;
  } else {
    const windowWidth = window.innerWidth || 1, windowHeight = window.innerHeight || 1;
    const ratio = width / height;
    let stageWidth = windowWidth, stageHeight = windowWidth / ratio;
    if (stageHeight > windowHeight) { stageHeight = windowHeight; stageWidth = windowHeight * ratio; }
    frame = {
      x: Math.round((windowWidth - stageWidth) / 2), y: Math.round((windowHeight - stageHeight) / 2),
      width: Math.round(stageWidth), height: Math.round(stageHeight),
    };
  }
  window.dispatchEvent(new Event('screen-shape'));
}

// Where the admin's screen shape sits in the 3D view, in pixels ({ x, y, width, height }), or null (Auto: the
// whole view). scene.js frames the tree for it and widens the camera's view to the whole window round it.
export const shapeFrame = () => frame;

// next: the admin's tree3dParameters.screenSize ({ preset, width, height }) or nothing (Auto).
export function applyScreenShape(next) {
  const key = JSON.stringify(next || null);
  if (key === JSON.stringify(shape)) return;
  shape = next || null;
  layout();
}

window.addEventListener('resize', layout);
