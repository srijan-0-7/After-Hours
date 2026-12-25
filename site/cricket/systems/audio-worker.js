// Makes the sounds beside the game instead of inside it, so opening a match does not stop the picture. `from` is the module whose sounds are wanted (cricket or rackets).
onmessage = async ({ data: { from, jobs, rate } }) => {
  const { cook } = await import('./audio.js'); if (from) await import(from);
  for (const n of jobs) { const { d, sr } = cook(n, rate); postMessage({ n, d, sr }, d.map((a) => a.buffer)); }
  postMessage({ done: true });
};
