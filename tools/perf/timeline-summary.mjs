// TIMELINE=1 with compare-walk.mjs writes a browser trace beside the
// walk profile. Pass the two files in that order. Run one build per ID.
import {readFileSync} from 'node:fs';
const [events, run] = process.argv.slice(2).map(path => JSON.parse(readFileSync(path, 'utf8')));
const marks = new Map(), flushes = [];
for (const [ts, duration,,, name] of events) {
  if (/^walk-\d+$/.test(name)) marks.set(Number(name.slice(5)), ts);
  if (name === 'RasterDecoderImpl::DoEndRasterCHROMIUM::Flush') flushes.push([ts, ts + duration]);
}
const count = run.intervals?.length;
if (![240,720].includes(count) || marks.size !== count || run.queue?.length !== count)
  throw Error('Expected a full TIMELINE walk');
// The longer flush can start before a sampled interval. Report only
// overlapping time. Sub-millisecond events were omitted at capture.
function describe(start, end) {
  const intervals = run.intervals.slice(start, end);
  const worst = Math.max(...intervals);
  const frame = start + intervals.indexOf(worst);
  const from = marks.get(frame - 1), until = marks.get(frame);
  const overlap = Math.max(0, ...flushes.map(([a,b]) => Math.min(b, until) - Math.max(a, from)));
  return {frame, worst, late:intervals.filter(t => t > 1000 / 30).length,
    longestFlushOverlapMs:+(overlap / 1000).toFixed(2),
    outstandingAtEnd:run.queue[frame].outstanding};
}
console.table({arrivalAfterFirst:describe(1,30), firstTurn:describe(76,91), walking:describe(30,count)});
