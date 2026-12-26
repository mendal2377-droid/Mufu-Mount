import {reliefPlugin} from './tools/build-relief.mjs';
import {buildLandings} from './tools/build-landings.mjs';
import {buildCity} from './tools/build-city.mjs';
import { defineConfig } from "vite";
export default defineConfig({
  plugins: [reliefPlugin(),{name:'city-cells', async buildStart(){ await buildCity(); buildLandings(); }}],
  build: { rollupOptions: { output: { manualChunks: { three: ["three"] } } } },
});
