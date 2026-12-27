// A query over the same commits, answered with and without an index.
// Rows read are counted here, as the threads light up.
import commits from './commits.js';
import { light } from './cloth.js';

const NAMES = ['processor', 'power', 'radios', 'screen', 'cameras', 'sound'];
const $ = (s) => document.querySelector(s);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let part = 4, indexed = false, raf = 0, ran = false;

function run() {
  const hits = commits.flatMap((k, i) => (k[1] === part ? [i] : []));
  const reads = indexed ? hits : commits.map((_, i) => i);
  document.querySelectorAll('[data-part]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.part === part));
  $('#index').setAttribute('aria-checked', indexed);
  $('#name').textContent = `'${NAMES[part]}'`;
  $('#why').textContent = indexed
    ? `The index already knows where the ${hits.length} matching rows are, so nothing else gets touched.`
    : `SQL Server can’t know where the matches are, so it reads all ${commits.length} rows to find ${hits.length}.`;
  cancelAnimationFrame(raf);
  const time = calm.matches ? 0 : 350 + reads.length * 1.3, start = performance.now();
  const step = (now) => {
    const done = time ? Math.round(clamp01((now - start) / time) * reads.length) : reads.length;
    const seen = new Set(reads.slice(0, done));
    $('#rows').textContent = done;
    light((i) => (seen.has(i) ? (commits[i][1] === part ? 1 : 0.42) : 0.1));
    if (done < reads.length) raf = requestAnimationFrame(step);
  };
  step(start);
}
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);

$('#parts').addEventListener('click', (e) => { const b = e.target.closest('[data-part]'); if (b) { part = +b.dataset.part; run(); } });
$('#index').addEventListener('click', () => { indexed = !indexed; run(); });
new IntersectionObserver(([e]) => { if (e.isIntersecting && !ran) { ran = true; run(); } }, { threshold: 0.45 }).observe($('[data-cloth="table"]'));
$('#rows').textContent = commits.length;
