// The manifest uses the fixed Obsidian store icon. Toolbar changes are local
// to the entire profile, never scoped to a page, URL or tab.
const MarginToolbar = (() => {
  const watchFile = 'scheme-watch.html';
  const watchUrl = chrome.runtime.getURL(watchFile);
  const supportsWatch = !!(chrome.offscreen?.createDocument && chrome.runtime.getContexts);
  const defaults = chrome.runtime.getManifest().action.default_icon;
  const pearl = Object.fromEntries(Object.entries(defaults).map(
    ([size, path]) => [size, path.replace('icons/', 'icons/pearl/')]
  ));
  const canSet = typeof chrome.action?.setIcon === 'function';
  let painted, hint, watching = false, warned = false;
  let chain = Promise.resolve();
  let generation = 0;

  async function icon(theme) {
    if (theme === painted) return;
    await chrome.action.setIcon({ path: theme === 'light' ? pearl : defaults });
    painted = theme;
  }

  async function exists() {
    const open = await chrome.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT'], documentUrls: [watchUrl]
    });
    return open.length > 0;
  }

  async function sync(id) {
    // Always re-read the current choice. A late system notification must
    // never take precedence over a more recent explicit selection.
    const data = await chrome.storage.local.get(SETTINGS_KEY);
    if (id !== generation) return;
    const choice = data[SETTINGS_KEY]?.theme;
    if (choice === 'light' || choice === 'dark') {
      watching = false;
      try { await icon(choice); }
      finally {
        if (supportsWatch && await exists()) await chrome.offscreen.closeDocument();
      }
      return;
    }
    if (supportsWatch) {
      try {
        if (!await exists()) {
          await chrome.offscreen.createDocument({
            url: watchFile, reasons: ['MATCH_MEDIA'],
            justification: 'Follow the system color scheme for the toolbar icon while the Margin popup is closed.'
          });
        }
        const result = await chrome.runtime.sendMessage({type:'MARGIN_READ_SCHEME'});
        if (typeof result?.light !== 'boolean') throw new Error('No system color preference available');
        hint = result.light ? 'light' : 'dark';
        watching = true;
        warned = false;
      } catch (error) {
        watching = false;
        if (!warned) console.warn('Margin will follow the appearance reported by its open views.',error);
        warned = true;
      }
    }
    if (id === generation && hint) await icon(hint);
  }

  // Serialize starts, stops and icon writes so fast toggles can never open
  // duplicate monitors or let an older asynchronous write finish last.
  function refresh() {
    if (!canSet) return Promise.resolve();
    const id = ++generation;
    chain = chain.then(() => id === generation ? sync(id) : undefined)
      .catch(error => { painted = undefined; console.warn('Margin toolbar update failed.', error); });
    return chain;
  }

  function fallback(light) {
    if (!canSet || watching || typeof light !== 'boolean') return;
    const next = light ? 'light' : 'dark';
    if (hint === next && painted) return;
    hint = next;
    return refresh();
  }

  if (canSet) {
    chrome.runtime.onInstalled.addListener(refresh);
    chrome.runtime.onStartup.addListener(refresh);
    chrome.storage.onChanged.addListener((changes, area) => {
      const settings = changes[SETTINGS_KEY];
      if (area === 'local' && settings && settings.oldValue?.theme !== settings.newValue?.theme) refresh();
    });
  }
  return {
    fallback,
    changed(sender) {
      if (sender.id !== chrome.runtime.id || sender.url !== watchUrl) return;
      return refresh();
    }
  };
})();
