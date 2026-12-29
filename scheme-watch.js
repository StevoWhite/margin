// A single event-driven query. No polling, local storage, page data or network.
(() => {
  const media = matchMedia('(prefers-color-scheme: light)');
  chrome.runtime.onMessage.addListener((request, sender, reply) => {
    if (request?.type === 'MARGIN_READ_SCHEME' && sender.id === chrome.runtime.id) {
      reply({light: media.matches});
    }
    return false;
  });
  media.addEventListener('change', () => {
    chrome.runtime.sendMessage({type: 'MARGIN_SCHEME_CHANGED'}).catch(() => {});
  });
})();
