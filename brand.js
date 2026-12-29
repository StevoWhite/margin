// Extension-owned views use the same setting as the toolbar. Each browser
// page chooses its logo and favicon locally, including when already open.
window.MarginBrand = (() => {
  const image = document.querySelector('[data-margin-orb]');
  const favicon = document.querySelector('link[rel="icon"]');
  let reported = '';
  function apply(theme, mode) {
    const folder = theme === 'light' ? 'icons/pearl/' : 'icons/';
    const imageUrl = chrome.runtime.getURL(folder + 'icon64.png');
    const tabUrl = chrome.runtime.getURL(folder + 'icon32.png');
    if (image && image.src !== imageUrl) image.src = imageUrl;
    if (favicon && favicon.href !== tabUrl) favicon.href = tabUrl;
    if (mode !== 'system') { reported = ''; return; }
    if (reported === theme) return;
    reported = theme;
    chrome.runtime.sendMessage({type:'MARGIN_SCHEME_HINT', light:theme === 'light'}).catch(() => {});
  }
  if (document.currentScript.hasAttribute('data-auto')) {
    const key = 'margin.settings.v1';
    const media = matchMedia('(prefers-color-scheme: light)');
    let current = 'system';
    let changed = false;
    function update() {
      const choice = current === 'light' || current === 'dark' ? current : 'system';
      const resolved = choice === 'system' ? (media.matches ? 'light' : 'dark') : choice;
      document.documentElement.dataset.theme = resolved;
      apply(resolved,choice);
    }
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !changes[key]) return;
      changed = true;
      current = changes[key].newValue?.theme;
      update();
    });
    media.addEventListener('change', update);
    chrome.storage.local.get(key).then(data => {
      if (changed) return;
      current = data[key]?.theme;
      update();
    }).catch(update);
  }
  return {apply};
})();
