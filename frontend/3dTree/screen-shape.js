// Owner: Role 2, Wei Jie.
// The admin's screen shape for the 3D tree (3D Scene Controls > Screen size, tree3dParameters.screenSize; the server
// checks it: backend/features/parameters/screenSize.js), as the 2D tree's (frontend/tree/tree.js applyScreenShape).
// Auto: the scene fills the window, as it always has. A preset (e.g. the ESG Centre's 7 m x 2 m LED wall) or a
// custom width and height: the page (.reserve: its title card, panels and buttons) is laid out in that shape, as
// large as the window allows, centred, and the tree is framed for that shape there; the 3D scene itself (.view)
// still fills the whole window, so the sky, hills and river carry on round the shape and nothing is left black
// (scene.js updateSize: the camera framed for the shape, its view widened to the window, shapeFrame). Not in the
// capture mode for the 2D tree's pictures (?capture2d=1), which has its own size.

let shape = null;
let frame = null; // where the shape sits in the window (and in .view): { x, y, width, height } in pixels, or null
const capturing = new URLSearchParams(location.search).get('capture2d') === '1';

function layout() {
  const root = document.querySelector('.reserve');
  if (!root) return;
  const width = Number(shape?.width), height = Number(shape?.height);
  const fixed = !capturing && Boolean(shape) && shape.preset !== 'auto' && width > 0 && height > 0;
  document.body.classList.toggle('fixed-shape', fixed);
  const view = root.querySelector('.view');
  const sides = ['left', 'top', 'right', 'bottom', 'width', 'height'];
  if (!fixed) {
    sides.forEach(property => { root.style.removeProperty(property); view?.style.removeProperty(property); });
    frame = null;
    window.dispatchEvent(new Event('screen-shape'));
    return;
  }
  const windowWidth = window.innerWidth || 1, windowHeight = window.innerHeight || 1;
  const ratio = width / height;
  let stageWidth = windowWidth, stageHeight = windowWidth / ratio;
  if (stageHeight > windowHeight) { stageHeight = windowHeight; stageWidth = windowHeight * ratio; }
  Object.assign(root.style, {
    left: `${Math.round((windowWidth - stageWidth) / 2)}px`,
    top: `${Math.round((windowHeight - stageHeight) / 2)}px`,
    right: 'auto',
    bottom: 'auto',
    width: `${Math.round(stageWidth)}px`,
    height: `${Math.round(stageHeight)}px`,
  });
  // The scene fills the whole window round the shape (.view is placed inside .reserve, so it reaches back out).
  const left = Math.round((windowWidth - stageWidth) / 2), top = Math.round((windowHeight - stageHeight) / 2);
  if (view) Object.assign(view.style, { left: `${-left}px`, top: `${-top}px`, right: 'auto', bottom: 'auto', width: `${windowWidth}px`, height: `${windowHeight}px` });
  frame = { x: left, y: top, width: Math.round(stageWidth), height: Math.round(stageHeight) };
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
