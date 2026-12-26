import {startLanding} from './landing-data.js';
import reliefUrl from 'virtual:atlas-relief';
import './style.css';
import {createAtlasMap} from './atlas-map.js';
import {FACTS} from './city-game.js';
import {WORLDS} from './destinations.js';

// The paper map can accept a destination before the GPU or even three.js is ready.
// Hand the same dialog to the city so zoom, focus and an open card survive setup.
async function start() {
  const response = await fetch('/city/nanjing.json');
  if (!response.ok) throw Error('Map unavailable');
  const data = await response.json();
  let pending, landing;
  const waiting = document.createElement('dialog');
  waiting.id='opening-place';
  waiting.innerHTML='<p role="status">Opening the 3D view…</p><button>Back to map</button>';
  document.body.append(waiting);
  const back = () => {
    pending = null;
    landing?.cancel(); landing=null;
    waiting.close();
    atlas.open({home:true,onView3d:()=>actions.view3d()});
  };
  waiting.querySelector('button').onclick=back;
  waiting.oncancel=e=>{e.preventDefault();back();};
  const queue = action => {
    pending = action;
    waiting.showModal();
  };
  const actions = {ctx: () => ({}), go: id => {
    if(WORLDS[id]?.world==='core' && typeof DecompressionStream==='function')
      landing=startLanding(id,WORLDS[id].spawn);
    queue(() => actions.go(id,landing));
  },
    view3d: () => queue(() => actions.view3d())};
  const atlas = createAtlasMap({data, places: data.landmarks, walkIn: id => !!WORLDS[id],
    facts: id => FACTS[id]?.[0]?.t || '', ctx: () => actions.ctx(),
    go: id => actions.go(id), lead: (...args) => actions.lead(...args),
    toast: text => actions.toast?.(text)});
  atlas.open({home: true, onView3d: () => actions.view3d()});
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  // Begin the immutable atlas download only after the paper map is usable.
  const relief = reliefUrl && typeof DecompressionStream === 'function'
    ? fetch(reliefUrl).then(r => {
      if (!r.ok) throw Error('Atlas relief unavailable');
      return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    }).catch(() => null) : null;
  const {load} = await import('./main.js');
  await load({data, relief, atlas, actions, waiting, resume: () => {
    waiting.remove();
    if (pending) { atlas.close(); pending(); pending=null; landing=null; }
  }});
}
start().catch(error => {
  console.error(error);
  document.querySelector('#opening-place')?.remove();
  document.querySelector('#atlas-map')?.close();
  document.querySelector('#load-status').textContent = 'Unable to open Nanjing. Please reload.';
  const retry = document.querySelector('#enter');
  retry.hidden = retry.disabled = false;
  retry.textContent = 'Retry';
  retry.onclick = () => location.reload();
});
