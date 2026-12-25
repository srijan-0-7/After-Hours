/** Only start play once the HUD has a working stylesheet. */
export function loadStyle(link) {
  const source = new URL(link.href);
  return new Promise((resolve, reject) => {
    let attempt = 0;
    link.onload = () => { link.onerror = link.onload = null; resolve(); };
    link.onerror = () => {
      if (++attempt > 3) {
        link.remove();
        reject(new Error('Could not load ' + source.pathname));
        return;
      }
      setTimeout(() => {
        if (!link.isConnected) return resolve();
        source.searchParams.set('retry', attempt);
        link.href = source.href;
      }, 350 * 2 ** (attempt - 1));
    };
    document.head.append(link);
  });
}
