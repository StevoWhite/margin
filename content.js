(() => {
  if (globalThis.__marginLoaded) return;
  // Do not mark the script initialized before its prerequisites are available.
  if (!document.body) return;
  if (!globalThis.CSS?.highlights || typeof Highlight === "undefined") {
    console.warn("Margin: CSS Custom Highlight API is unavailable on this page.");
    return;
  }
  globalThis.__marginLoaded = true;

  const STORE_KEY = "margin.highlights.v1";
  const SETTINGS_KEY = "margin.settings.v1";
  const COLORS = {yellow:'#ffe167',pink:'#f6a6c1',blue:'#a7d8f7',lavender:'#cab8f5'};
  // Local PNGs keep the reading tools independent of web-accessible extension URLs.
  const graphite = 'data:image/png;base64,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';
  const pearl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAYAAACM/rhtAAAACXBIWXMAAAsSAAALEgHS3X78AAANLUlEQVRYw61Y11JjVxalZ8ausv0JXWW/2TX+ivb8Q785PfUP9KNd5sEuu9s0JjUIEUUGESREDiKDRBBZElESIksEETpZYc9a594r6LY9bs8MVbuuJG5Yd+291t7nZGS8xZ+I/M1qtf7d+G42m98fGZn4bGRsInN8fKp9bGzCPzo6ERseHks6nSPJgQFnrKdnwN/Z2dtut3dmtrTYP+M1xvW8F++Z8b/+iWTcsVqFN7vD7z09zk+mp+ceezwLAe+qX4KBsKyvb8nKslc8nkVxu2dlatItkxOIKbe4XDMyhejtc4rd3hG0Wu1ZZTXWT/SXvqO/9J3/EpzcGR4e/gc/Dw4O3p2fXzBtbGw9Pz2Nyd7egeBzanXFl1heWkksLCylFuaXZB4g52Y9gpcQ19R0anLClRgdHU+A2dTI8LgMI1rbHC/q6hrNFovlLu/NZxgEvPVfZmbm34wUzM7Of7kTCkfiv8bl5OQsFQruJNbXN5M+75p4vT7xef3iXfXJ6ooXTK7K8tKqLC4A7LwG1u2alomJKRkZGU8ODg4n+vqdqf6BEalvaImUlFu+NEqIz/wr4O7cv5/5rs+3Vvzq1a8Sj8dTx8fRRDAQSm1tbsvmxpaKjfVNHDfVkbG+ti5+3xpA+2QFgJeWVhSrM9MeMiqoVxkeGk319vQnUJ8pm71LSsqqivHMd/nMPwWZmamxVl1d/UEgsNOBi+Tli5fxw8OjZCgUlsB2UI+ABFVon43fAlvbso0X2AL49bUN8YPl1RWN0bm5BVWjE+MuGRkek76+waTD0R13dPSIudTS8fBh1gcGQX9YczySuWAw7CC466vr+MHBkYTDe4I0y04wLGEeQ9oxvHMrQjv4XYtQIKQAb22CWQD1oQSWDTZn5iAil4yOjBOk2GwdcXt7txSXVnbcv3//XR3Ond+1Eh5RXyaCu4hdxvf3D2UX4AgwvLMru4g9fN7f3Zf9PS0OjNjXjvz/HgDvIhRQsLqxviFr/jVVpxSTARLiEdgRhRNvbesQk6nc9LssAo/yOKjx6/PzCzk9PUvs4WEKWBjAwjowBeRAjg4O5fjwSI6P3gj8dnRwIIf7BA+guC4cCsGOgmBzS9ZQnxQSBeSG/YyPTcqgc0Q6kObmFnuivrFF8vNLvja88rXUdnY6P9reDh5EIydI025qB2wp1m6BOySwo2OJHB9LNBKRk0gUEZHTaDT9mRE9JtjDNFCmnzW7CSH5dZCeuXn45LTQfnrBIlKdslptUlpWdfD991kfpbEZqV1YWi46PjqRQCAEteKGwR1Va7u7exprYCdypAM7icrZyQniVM5PbwV+Y5wiTqIRnA9Gce0BQe7sqLokSFrT0uIy1D2nlA37EaharM22RGOTTZ4WlRbeLruMsTH3p8srvuvNTdxgYzsFJhVAFr9iLg1OA3Z+eiaxszO5OL8V+H55fq4+x85OJQbwZ2A2CraPwTyZpICo8jX/upZqz4JMwX5Yi729FExnqq6hWUpKLVc5OYX/TNcg2xfb1traZhwdQghQsYf0kr3jQw0cmYmBqQsAuYzF5EqP64sLPWIq+D+ew3OZfoNJ1mQI9Ujv9Pn8sJ9lmXbPyRhqcWBgSGg5Tda2OGuxqKj0kQLnmHO87572bK35edF6cgO9lb62A/b2oFYKgjV3GtVSGgNDCtSlBuoZjs+vLnG8VJ+f6b9fxfASOFelHC8XQRa0VIeVsqlqGjk6lUxOumQIYunq6pOWVkcSXQYAyzYzMzFgOJ2j/5qdXZTFxRW0Lr8YACkQ2obB3lmU7CGVePAV2QIgAtPiSo9LHawBEmyeaSCZaoqG9kNV08hXligWPc1DY4ZYpLbOKuYSixQUlN7LGB93fevzbYDulfgqDJUtSwMY1gAiPVTomUrtmVzHLhR7zy81YC8Y128EmSRABOuSAE/0WkynGc9hl8FkpKYezbid0t7ehT7dHK+tb5aCwtJvMkZHp2wrKz7WQ4IAYdSowYAO8EADiDqiSvmwa7CiUqmDe3nNuJZXz67lJUMHqZhkPRq1iJek9ezvAmAwpHq5F8bN7uKa0gD292t12NDYllAAn5bYCNA7P78sCwvLSe9rDO5qAA91gKi/i7NzJQJVd5caEAXwmQbw1TP9u55unqcEkwZ4BIB7ikG2QC+IUQDJ4OiE9PUbQrElq2sa5WlhiRfz2PgFCxUnpjiBsDYCWwHVa29SHAGDJ6gn1l8M4DRh/BYg4haDfBmKJYZrT+GLCiBSzCGDAFcVgwuqq2gMOgUDhDQ1taWqqhokv6AkRoBJDpiciJfhTfSobQDcgQ/ybaliDeDrKb4NkKBuAF6r3zWhAOC5DhD3MGqQhq1EoncUioQdpb8vDVAqKusk/6k5meEcGk26XLNKTRw22YrYN1knewDI9hY9jiiDphlfxW5YvKnB1+PFtWY3SsW0Gho2jJ4vu6tsJqBmx+VFw2bcMjQ0poukWxqbWqXSUgsGi5MZaNYxF+a02RlPisbpU1azqdJwW8msIRb75dmNDz7T1fziimAvVSh16+xdptkjwCM55ACCzHBe5HP4PE42E5hssNiS7u5+dhOpr29OVVrAYH7xOXxwxOtyz3CYTLJgWRdr/o10mpkSdgH6GFuX0dK0DhJLg3yuW4vqKDEttTyX15wcRdSUs5euv3W10NIEMo36m5BBdJLOzj5pa3XAB5uSlZZ6MGj2ZmCNYJvGSD41OZ2YxRqCTZxvR58KBm7EomoRIOlp7LUUjFaT5+kWx8+qg5xp4G7738Hunhq9yB4n7eWlZUzZHjUXDg2NSh96MT0QCpbq6oZEVXWD5OUXt2X0dDq/daMfjo9Nxd2oRb4Vi5ezG72Krs+6oWDoYyesR2U7el9WYLXUExRTyv8p5hQ4fZrBoMDaI3u0swXMhDMoLayp1TTT1dUvbRhaG9CHLVX1cTKYk2f6JsNu7/2M/sOJgrUwM+NRawjeZJ2K1gWzq3xRAxlRNRnRR66T9Jh1HtXUSmBRNSAcqrrbRRaMedC3qo1aqHm1hh5hB+mFeju6BQt8qatrkvKKaiksKpWcnIJ7GQ6H431MtJvYKYBZTiYp+TkoawkK41piQ/dFgjREw3oiUCqTtUlWozooNbkgpazb/fDrwypLh2sTD+7PVR6nGIqjq7tP9eDGxlZBapMVlbVM70Z2dvZ7aqKxO7oeEeDg4Eh8bHQSgplR/mTUIz2LtRNUY1hIT/m+Yudw/yAdBM9S2FejPgZelAfnP76kH8zRVmhn2rg/pQYELpwcjh5pabZTHFJRURMnwF/yix6l58Eaq/VTyPuKQyPeKMW1wrR7VoHkG7NnGjVJj6TR7oBRDqDG6m7XWNnh96C+BN3c2FBlwpa2iJf1eObVfcexkGdJsfd2dvVKa2s7rUUslroUhlWq92ZgNcbqhoaWQl4AkAmqim9I0XB3gCuxVQjHDzY5xylGAXRbD5ZAek3MRTyEwPPI/irsRK2L1S7DDNbFGrgBPIvzHzaXVOeAcjFiVSbKK2ogjqeF6dWdsWjKzTV/iGl2vxMXAWSSIHkzbl1w7UB1M+Vsh/RKWoUCq2JdBVmmuLz6NgjP53Wz2l6NtrMwPKqYI7h2gGtutqnUlpdXJ80lFag9035m5qMPby/o0ks8s7nqK0od/TDR09MPfxqRMUwZ9CpOHATKGiIjfDiFxBIgGLUvg+/8Hy1kHudRqS61N+NW9xlyAlyfzpztBlwlas5UXJ5ASFZW7levLTvfXLiXVVQVceQB9fFuqAt7fWqrguMQbcitgHqEps60sU4Jmsrkd4Ka0Rnji41DdEwpvY413tnRq8BZra3KUiAKKS4uj7P2srLyi/7T9oei88GDB++UlFQ62LTbWtvjHZ09SmkDeAA2fhRQioh7gOg+WgCMSw/+PoH65Xk834nrOKWwz7Y7upQgWHO1tZrfFZnK4hzvH/+c68jEtssfbn3cRv755w8/wDaEw2brgnm2Y++kK9mlanNArb64G8AaJbOMYT1ougQ1ODCsziNj3egQtBEbSqcZVgIxKkGUl1UnTQa4x7mOh1l/snn05vbbA7P5Hci9qAHmiQV1Ci6f4Oqf2xQE2wNGCOA3gYUP/8/z2FtpwNwxoI3UYEqurKhNFWv1lmK3+OmnbBOZe6vtt9sgjSL9JS/vC2xHRLB3osaghobWREtrexLpVxZxOzgqtbU5kEYH91qkCS9XX29VjMF8k7QRpDRVbK6UJ9kFke9/zPrCeN5bg/u9LeDsbNPdQlNJUUmZ5XkDhsk6slHbmKqra07U17ck6uqsKTJEMCx8MlVVXY+ZrjZRWmpJFJsrUgCHHYMqyc4pePHoUbbphx+y7+rg/voW8G3h6Dvy6gYFBQUfY6X1GCwEqDquX2tQ7Bwu2Z7Kyqu5bcENIBVlUGhpWTW9jYwFfn6S9/OTH598/H/ZRP+jlGuMWt/LKTDdy8szfYep1w4Avty8ohhH9Nw8U/KX3KexrOw8P0DZs7JyvvspK+deuvFzkxT3etuU/hvjOusMehSsVQAAAABJRU5ErkJggg==';
  const orbStyle = 'display:inline-block; flex:none; width:19px; height:19px; border-radius:50%; background: url("' + graphite + '") center/contain no-repeat;';
  const HIGHLIGHT_NAME = "margin-yellow";
  let readerTheme = "dark";
  let sidebarPosition = "right";
  let pendingFocusId = null;
  let restorationBusy = false;
  const FOCUS_NAME = "margin-focus";
  const pageUrl = () => location.href.split("#")[0];
  let saved = [];
  let rendered = new Map();
  let selectedRange = null;
  let rerenderTimer;
  let highlightLoadVersion = 0;
  let selectionTimer;
  let focusTimer;

  // The selection toolbar lives outside the article body in a Shadow DOM.
  // Page CSS (including global button resets) cannot hide or restyle it.
  const triggerHost = document.createElement("div");
  triggerHost.id = "margin-floating-toolbar";
  triggerHost.style.setProperty("position", "fixed", "important");
  triggerHost.style.setProperty("z-index", "2147483647", "important");
  triggerHost.style.setProperty("display", "none", "important");
  triggerHost.style.setProperty("pointer-events", "none", "important");
  triggerHost.style.setProperty("width", "max-content", "important");
  const triggerShadow = triggerHost.attachShadow({ mode: "closed" });
  const triggerStyle = document.createElement("style");
  triggerStyle.textContent = `
    *, *::before, *::after { box-sizing: border-box; }
    .palette { pointer-events: auto; display: flex; align-items: center; gap: 9px;
      border: 1px solid #414146; border-radius: 999px; background: #1d1d20;
      padding: 9px 14px; box-shadow: 0 13px 34px #0005, 0 2px 5px #0002;
      -webkit-font-smoothing:antialiased; }
    .label { font: 700 9px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;
      letter-spacing: .16em; color: #f3c5a4; margin-right: 2px; }
    :host([data-theme="light"]) .glyph { background-image:url("${pearl}"); }
    .glyph { ${orbStyle} margin-right:1px; }
    button { all: unset; box-sizing: border-box; width: 24px; height: 24px;
      border-radius: 50%; display: block; cursor: pointer; border: 2px solid #1d1d20;
      outline: 1px solid #777680; transition: transform 120ms ease,outline-color 120ms ease; }
    button:hover { transform: scale(1.12); outline-color:#fac7a3; }
    button:focus-visible { outline: 2px solid #f3e6c7; outline-offset: 3px; }
    button:disabled { opacity: .45; cursor: wait; }
    :host([data-theme="light"]) .palette {
      background:#fff; border-color:#dcdade; box-shadow:0 9px 28px #15131b21,0 2px 6px #15131b0c; }
    :host([data-theme="light"]) .label { color:#883d20; }
    :host([data-theme="light"]) button { border-color:#fff; outline-color:#a39fa8; }
    :host([data-theme="light"]) button:is(:hover,:focus-visible) { outline-color:#79371e; }
    @media (prefers-reduced-motion:reduce){button{transition:none;}}
  `;  const palette = document.createElement('div');
  palette.className = 'palette';
  const label = document.createElement('span');
  label.className = 'label';
  label.textContent = 'MARK';
  const paletteGlyph = document.createElement('span');
  paletteGlyph.className = 'glyph';
  paletteGlyph.setAttribute('aria-hidden', 'true');
  palette.append(paletteGlyph, label);
  const colorButtons = new Map();
  for (const [name, hex] of Object.entries(COLORS)) {
    const button = document.createElement('button');
    button.type = 'button'; button.dataset.color = name;
    button.style.background = hex;
    button.setAttribute('aria-label', `Highlight ${name}`);
    button.title = `Highlight ${name}`;
    button.addEventListener('pointerdown', event => event.preventDefault());
    palette.append(button); colorButtons.set(name,button);
  }
  triggerShadow.append(triggerStyle, palette);
  document.documentElement.appendChild(triggerHost);


  // An isolated, locally rendered navigation rail. Shadow DOM keeps the site's
  // own button/sidebar typography from leaking into Margin's UI (and vice versa).
  const sidebarHost = document.createElement("div");
  sidebarHost.id = "margin-highlight-sidebar-root";
  sidebarHost.setAttribute("aria-label", "Margin highlights navigation");
  sidebarHost.hidden = true;
  const shadow = sidebarHost.attachShadow({ mode: "closed" });
  const uiStyle = new CSSStyleSheet();
  uiStyle.replaceSync(`
    :host {
      all: initial; position: fixed !important; top: 82px; right: 14px;
      z-index: 2147483646; font: 13px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
      color: #f0eee5; pointer-events: none; direction: ltr;
      -webkit-font-smoothing: antialiased;
    }
    :host([hidden]) { display: none !important; }
    :host([data-position="left"]) { right:auto; left:14px; }
    :host {
      --base:#141416; --ink:#faf9f6; --sub:#b6b5be; --paper:#1e1e21; --rule:#313136;
      --hover:#303035; --edge:#43434a; --accent:#f6c5a2; --tint:#302827; --ring:#895f52;
      --shade:0 15px 42px #0005,0 2px 6px #0003; --glow:#a978a31a;
      color-scheme:dark;
    }
    :host([data-theme="light"]) {
      --base:#faf9f8; --ink:#222225; --sub:#60606a; --paper:#fff; --rule:#e4e3e6;
      --hover:#efedef; --edge:#d7d5da; --accent:#92431f; --tint:#fff4ed; --ring:#d19c7b;
      --shade:0 12px 32px #16121f1a,0 2px 6px #16121f0a; --glow:#c592c11f;
      color-scheme:light;
    }
    *,*::before,*::after { box-sizing:border-box; }
    [hidden] { display:none !important; }
    button { font:inherit; cursor:pointer; padding:0; color:var(--ink); background:none; border:0; }
    button:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
    button:disabled { cursor:default; opacity:.46; }
    .panel,.toggle {
      pointer-events:auto; box-shadow:var(--shade); background:var(--base);
      color:var(--ink); border:1px solid var(--edge);
    }
    .toggle,.identity,.head,.head-actions,.search-row,.nav,.foot,.entry-actions,.color-options {
      display:flex; align-items:center;
    }
    .toggle { margin-left:auto; gap:9px; padding:10px 15px 10px 11px; border-radius:999px; font-size:12px; font-weight:650; }
    :host([data-theme="light"]) .mark { background-image:url("${pearl}"); }
    .mark { ${orbStyle} }
    .identity { gap:10px; min-width:0; }
    .identity .mark { width:27px; height:27px; flex:none; }
    .panel {
      width:min(338px,calc(100vw - 28px)); max-height:min(72vh,600px);
      display:flex; flex-direction:column; overflow:hidden; border-radius:24px;
      background-image:radial-gradient(200px 110px at 94% 0%,var(--glow),transparent);
    }
    .head,.foot { justify-content:space-between; gap:8px; }
    .head { padding:17px 15px 11px 17px; }
    .title { font-size:17px; font-weight:650; letter-spacing:-.035em; margin-top:1px; }
    .kicker { color:var(--sub); font-size:9px; letter-spacing:.14em; font-weight:700; }
    .head-actions,.nav { gap:6px; }
    .head-actions { flex:none; }
    .close,.search-button,.clear-search,.delete-highlight {
      display:grid; place-items:center; border-radius:50%; width:30px; height:30px;
      font-size:20px; line-height:1; color:var(--sub); flex:none;
    }
    .search-button,.close,.step,.visibility,.undo-delete { background:var(--paper); border:1px solid var(--rule); }
    .search-symbol { width:12px; height:12px; display:block; border:1.65px solid currentColor;
      border-radius:50%; position:relative; margin:-2px 2px 0 -2px; }
    .search-symbol::after { content:""; width:6px; height:1.7px; background:currentColor;
      position:absolute; right:-5px; bottom:-3px; transform:rotate(47deg); border-radius:1px; }
    .search-row { padding:3px 14px 11px; gap:6px; }
    .search-row input,.note-input {
      background:var(--paper); color:var(--ink); border:1px solid var(--edge); outline:none;
      font:12px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;
    }
    .search-row input { min-width:0; flex:1; padding:8px 13px; border-radius:999px; }
    .search-row input::-webkit-search-cancel-button { display:none; }
    :is(input,textarea)::placeholder { color:var(--sub); }
    :is(.search-row input,.note-input):focus { border-color:var(--accent); }
    .search-count,.note-status { white-space:nowrap; font:10px/1.3 system-ui,sans-serif; color:var(--sub); }
    .nav { flex-wrap:wrap; padding:0 14px 5px 18px; }
    .position { margin-right:auto; color:var(--sub); font-size:11px; font-variant-numeric:tabular-nums; }
    .step,.visibility,.undo-delete,.expand,.note-toggle,.color-toggle { border-radius:999px; font-size:11px; font-weight:600; }
    .step,.visibility,.undo-delete { padding:7px 10px; }
    .items { overflow-y:auto; overscroll-behavior:contain; padding:7px 10px 11px;
      scrollbar-width:thin; scrollbar-color:var(--edge) transparent; }
    .entry { position:relative; display:flex; flex-direction:column; border-radius:16px;
      background:var(--paper); border:1px solid var(--rule); }
    .entry+.entry { margin-top:7px; }
    .entry:hover { border-color:var(--edge); }
    .entry:has(.item.active) { background:var(--tint); border-color:var(--ring); }
    .item { display:flex; gap:10px; width:100%; text-align:left; padding:11px 36px 6px 11px; border-radius:15px; }
    .item:disabled { opacity:.7; }
    .stripe { flex:none; align-self:stretch; width:3px; border-radius:3px; }
    .num { flex:none; width:19px; color:var(--accent); font-size:11px;
      font-variant-numeric:tabular-nums; font-weight:650; padding-top:2px; }
    .quote,.search-match-note { overflow:hidden; display:-webkit-box; -webkit-box-orient:vertical; overflow-wrap:anywhere; }
    .quote { -webkit-line-clamp:3; line-height:1.5; font-size:12.5px; white-space:normal; }
    .quote.expanded { display:block; -webkit-line-clamp:unset; }
    .search-match-note { -webkit-line-clamp:2; margin-top:5px; color:var(--sub); font:11px/1.45 system-ui,sans-serif; }
    .missing { display:block; font-size:10px; margin-top:5px; }
    .empty-page { padding:12px; color:var(--sub); font-size:12px; }
    .delete-highlight { position:absolute; top:5px; right:5px; width:27px; height:27px; font-size:18px; }
    .delete-highlight:enabled:hover { background:#c73d3922; color:#ffb6af; }
    :host([data-theme="light"]) .delete-highlight:enabled:hover { color:#8d3029; }
    .expand { display:block; margin:0 11px 6px auto; padding:3px 7px; }
    .entry-actions { flex-wrap:wrap; gap:4px; margin:0 8px 7px 45px; }
    .color-toggle,.note-toggle { display:inline-flex; align-items:center; gap:5px; padding:5px 8px;
      color:var(--sub); line-height:1.25; }
    .note-toggle,.expand,.missing,.undo-delete { color:var(--accent); }
    .note-dot { font-size:12px; }
    .color-dot,.color-choice { border-radius:50%; border:1px solid #0003; }
    .color-dot { width:10px; height:10px; display:inline-block; }
    .color-options { display:inline-flex; gap:6px; margin:3px 0 3px 3px; }
    .color-choice { width:18px; height:18px; }
    .color-choice:hover { transform:scale(1.1); }
    .color-choice[aria-pressed="true"] { outline:1.5px solid var(--ink); outline-offset:2px; }
    .note-editor { margin:0 11px 10px 12px; display:flex; flex-direction:column; gap:5px; }
    .note-input { display:block; width:100%; min-height:70px; resize:vertical; padding:9px 11px;
      border-radius:12px; background:var(--base); }
    .note-status { text-align:right; white-space:normal; }
    .foot { padding:11px 17px 13px; border-top:1px solid var(--rule); color:var(--sub); font-size:10px; }
    :is(.note-toggle,.color-toggle,.search-button,.toggle,.clear-search,.close,.undo-delete,.visibility,.step,.expand):enabled:is(:hover,[aria-expanded="true"]) {
      color:var(--ink); background:var(--hover); border-color:var(--edge);
    }
    @media (max-width: 480px) {
      :host { top: 12px; right: 8px; }
      .panel { width: min(320px, calc(100vw - 16px)); max-height: 75vh; }
    }
    @media (prefers-reduced-motion:reduce) { *,*::before,*::after{transition:none !important;} }
    @media (max-height: 570px) {
      :host { top:10px; }
      .panel { max-height:calc(100vh - 20px); }
      .head { padding:10px 13px; }
      .kicker { display:none; }
      .title { margin:0; }
      .search-row, .nav { padding:7px 12px; }
      .items { min-height:0; }
      .foot { padding:7px 13px; }
    }
  `);
  shadow.adoptedStyleSheets = [uiStyle];

  function ui(tag, className, label) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (label !== undefined) el.textContent = label;
    return el;
  }
  const sidebarToggle = ui("button", "toggle");
  sidebarToggle.type = "button";
  sidebarToggle.setAttribute("aria-label", "Open saved highlights on this page");
  const sidebarPanel = ui("section", "panel");
  sidebarPanel.hidden = true;
  sidebarPanel.setAttribute("aria-label", "Saved highlights on this page");
  const head = ui("div", "head");
  const heading = ui("div");
  heading.append(ui("div", "kicker", "MARGIN / READER"), ui("div", "title", "Page highlights"));
  const closeSidebar = ui("button", "close", "×");
  closeSidebar.type = "button";
  closeSidebar.setAttribute("aria-label", "Close highlight sidebar");
  const searchButton=ui('button','search-button');searchButton.type='button';
  searchButton.title='Search highlights on this page';
  searchButton.setAttribute('aria-label','Search saved highlights on this page');
  searchButton.setAttribute('aria-expanded','false');
  const searchSymbol=ui('span','search-symbol');searchSymbol.setAttribute('aria-hidden','true');
  searchButton.append(searchSymbol);
  const headActions=ui('div','head-actions');headActions.append(searchButton,closeSidebar);
  const identity=ui('div','identity');
  identity.append(ui('span','mark'),heading);
  head.append(identity,headActions);
  const searchRow=ui('div','search-row');searchRow.hidden=true;
  const searchInput=ui('input');searchInput.type='search';searchInput.maxLength=200;
  searchInput.placeholder='Find a passage or note…';
  searchInput.setAttribute('aria-label','Search highlighted passages and notes on this page');
  const searchCount=ui('span','search-count');searchCount.setAttribute('aria-live','polite');
  const clearSearch=ui('button','clear-search','×');clearSearch.type='button';
  clearSearch.title='Clear search';clearSearch.setAttribute('aria-label','Clear highlight search');
  clearSearch.hidden=true;
  searchRow.append(searchInput,clearSearch,searchCount);
  const navigation = ui("div", "nav");
  const positionText = ui("span", "position", "—");
  const previous = ui("button", "step", "← Previous");
  const next = ui("button", "step", "Next →");
  previous.type = next.type = "button";
  navigation.append(positionText, previous, next);
  const sidebarItems = ui("div", "items");
  sidebarItems.setAttribute("aria-label", "Highlights in reading order");
  const sidebarFooter = ui("div", "foot");
  const footerMessage = ui("span", "", "Click a passage to jump to its position.");
  const undoDeleteButton = ui("button", "undo-delete", "Undo delete");
  undoDeleteButton.type = "button";
  undoDeleteButton.hidden = true;
  undoDeleteButton.setAttribute("aria-label", "Restore the most recently deleted highlight");
  sidebarFooter.append(footerMessage, undoDeleteButton);
  const toggleVisibility = ui('button','visibility','Hide marks');
  toggleVisibility.type = 'button';
  toggleVisibility.title = 'Show or hide highlights without deleting them';
  navigation.append(toggleVisibility);
  sidebarPanel.append(head, searchRow, navigation, sidebarItems, sidebarFooter);
  let marksVisible = true;
  toggleVisibility.addEventListener('click', () => {
    marksVisible = !marksVisible;
    toggleVisibility.textContent = marksVisible ? 'Hide marks' : 'Show marks';
    paint();
  });
  shadow.append(sidebarToggle, sidebarPanel);
  document.body.appendChild(sidebarHost);

  let sidebarOpen = false;
  let orderedHighlights = [];
  let activeHighlightId = null;
  let sidebarEntries = new Map();
  let lastDeletedId = null;
  let deletionBusy = false;
  let footerError = '';
  let lastSearchPageUrl=pageUrl();
  let searchQuery='';
  let colorOpenId=null;
  let colorBusyId=null;
  function normalizedQuery(value) { return String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().trim(); }
  function matchedNoteSnippet(note,term) {
    const text=String(note||'').replace(/\s+/g,' ').trim();
    const at=Math.max(0,normalizedQuery(text).indexOf(term));
    const start=Math.max(0,at-35),end=Math.min(text.length,Math.max(start+155,at+term.length+65));
    return 'Note: '+(start?'…':'')+text.slice(start,end)+(end<text.length?'…':'');
  }
  function matchesSidebarQuery(item) {
    if (!searchQuery) return true;
    return normalizedQuery([item.quote,item.note,item.section].join(' ')).includes(searchQuery);
  }
  function resetPageSearch(){
    searchQuery='';searchInput.value='';clearSearch.hidden=true;
    searchRow.hidden=true;searchButton.setAttribute('aria-expanded','false');
    colorOpenId=null;
  }
  searchButton.addEventListener('click',()=>{
    const open=searchRow.hidden;
    if(!open){resetPageSearch();updateSidebar();return;}
    searchRow.hidden=false;searchButton.setAttribute('aria-expanded','true');
    updateSidebar();searchInput.focus();
  });
  searchInput.addEventListener('input',()=>{
    searchQuery=normalizedQuery(searchInput.value);clearSearch.hidden=!searchInput.value;
    updateSidebar();
  });
  clearSearch.addEventListener('click',()=>{
    searchInput.value='';searchQuery='';clearSearch.hidden=true;
    updateSidebar();searchInput.focus();
  });
  searchInput.addEventListener('keydown',event=>{
    if(event.key==='Enter'){
      event.preventDefault();
      if(orderedHighlights.length)jumpRelative(1);
    }
    if(event.key==='Escape'){
      event.stopPropagation();event.preventDefault();
      if(searchInput.value){searchInput.value='';searchQuery='';clearSearch.hidden=true;updateSidebar();}
      else {resetPageSearch();updateSidebar();searchButton.focus();}
    }
  });
  // Note drafts are held separately from the annotation list so a storage
  // change cannot erase text while the reader is typing. Writes are serialized
  // by the existing background MARGIN_UPDATE queue.
  const noteOpen = new Set();
  const noteDrafts = new Map();
  const noteTimers = new Map();
  const noteChains = new Map();
  const noteDirty = new Set();
  const noteStatuses = new Map();
  function setNoteStatus(id,text) {
    const status = noteStatuses.get(id);
    if (status) status.textContent=text;
  }
  function flushNote(id) {
    clearTimeout(noteTimers.get(id));noteTimers.delete(id);
    if (!noteDirty.has(id)) return noteChains.get(id)||Promise.resolve();
    const value=noteDrafts.get(id)||'';
    const prior=noteChains.get(id)||Promise.resolve();
    setNoteStatus(id,'Saving…');
    const task=prior.catch(()=>{}).then(async()=>{
      const reply=await chrome.runtime.sendMessage({type:'MARGIN_UPDATE',id,fields:{note:value}});
      if(!reply?.ok) throw Error(reply?.error||'Note could not be saved');
      if(noteDrafts.get(id)===value){noteDirty.delete(id);setNoteStatus(id,'Saved');}
      else {setNoteStatus(id,'Unsaved changes');}
    }).catch(error=>{noteDirty.add(id);setNoteStatus(id,'Save failed — edit or close to retry');
      console.warn('Margin note save:',error?.message||error);});
    noteChains.set(id,task);return task;
  }
  function scheduleNote(id) {
    clearTimeout(noteTimers.get(id));
    noteTimers.set(id,setTimeout(()=>flushNote(id),450));
  }
  window.addEventListener('pagehide',()=>{
    for(const id of noteDirty) flushNote(id);
  });
  function addNoteEditor(entry,row,actions) {
    const id=entry.item.id,hasNote=!!(entry.item.note||'');
    const toggle=ui('button','note-toggle');toggle.type='button';
    toggle.textContent=hasNote?'✎ Notes ·':'✎ Notes';
    toggle.title=hasNote?'View or edit saved commentary':'Add commentary to this highlight';
    toggle.setAttribute('aria-expanded',String(noteOpen.has(id)));
    toggle.addEventListener('click',()=>{
      if(noteOpen.has(id)){noteOpen.delete(id);flushNote(id);}
      else noteOpen.add(id);
      updateSidebar();
      if(noteOpen.has(id)) sidebarItems.querySelector(`[data-note-id="${id}"]`)?.focus();
    });
    actions.append(toggle);
    if(!noteOpen.has(id))return;
    const wrap=ui('div','note-editor');
    const input=ui('textarea','note-input');input.rows=3;input.maxLength=10000;
    input.placeholder='Add a thought about this passage…';
    input.setAttribute('aria-label','Commentary for highlighted passage');
    input.dataset.noteId=id;
    input.value=noteDrafts.has(id)?noteDrafts.get(id):(entry.item.note||'');
    const status=ui('span','note-status',noteDirty.has(id)?'Unsaved changes':(entry.item.note?'Saved':'Autosaves as you type'));
    noteStatuses.set(id,status);
    input.addEventListener('input',()=>{
      noteDrafts.set(id,input.value);noteDirty.add(id);
      setNoteStatus(id,'Saving…');scheduleNote(id);
    });
    input.addEventListener('blur',()=>{if(noteDirty.has(id))flushNote(id);});
    input.addEventListener('keydown',event=>{if(event.key==='Escape'){input.blur();}});
    wrap.append(input,status);row.append(wrap);
  }


  function addColorEditor(entry,actions){
    const id=entry.item.id,current=entry.item.color in COLORS?entry.item.color:'yellow';
    const toggle=ui('button','color-toggle');toggle.type='button';
    const dot=ui('span','color-dot');dot.style.background=COLORS[current];
    toggle.append(dot,document.createTextNode('Color'));
    toggle.title='Change highlight color';
    toggle.setAttribute('aria-label','Change color of highlight: '+entry.item.quote.slice(0,70));
    toggle.setAttribute('aria-expanded',String(colorOpenId===id));
    toggle.addEventListener('click',()=>{colorOpenId=colorOpenId===id?null:id;updateSidebar();});
    actions.append(toggle);
    if(colorOpenId!==id)return;
    const options=ui('div','color-options');options.setAttribute('role','group');
    options.setAttribute('aria-label','Choose highlight color');
    for(const [color,hex] of Object.entries(COLORS)){
      const choice=ui('button','color-choice');choice.type='button';
      choice.style.background=hex;choice.title=color[0].toUpperCase()+color.slice(1);
      choice.setAttribute('aria-label','Set highlight to '+color);
      choice.setAttribute('aria-pressed',String(current===color));
      choice.disabled=colorBusyId!==null;
      choice.addEventListener('click',async()=>{
        if(colorBusyId||current===color){colorOpenId=null;updateSidebar();return;}
        colorBusyId=id;choice.disabled=true;footerError='';
        try{
          const result=await chrome.runtime.sendMessage({type:'MARGIN_UPDATE',id,fields:{color}});
          if(!result?.ok)throw Error(result?.error||'Could not change highlight color');
          colorOpenId=null;await loadHighlights();
        }catch(error){footerError=error?.message||'Could not change highlight color.';}
        finally{colorBusyId=null;updateSidebar();}
      });
      options.append(choice);
    }
    actions.append(options);
  }

  function updateDeleteFooter() {
    footerMessage.textContent = footerError || (lastDeletedId ? 'Highlight deleted.' : 'Click a passage to jump to its position.');
    undoDeleteButton.hidden = !lastDeletedId;
    undoDeleteButton.disabled = deletionBusy;
  }

  async function deleteSidebarHighlight(id, button) {
    if (deletionBusy) return;
    deletionBusy = true;
    const previousUndoId = lastDeletedId;
    lastDeletedId = id; // Keep Undo visible even if the last highlight disappears.
    footerError = '';
    button.disabled = true;
    updateDeleteFooter();
    try {
      // Commit any commentary still being typed before taking the Undo snapshot.
      await flushNote(id);
      const response = await chrome.runtime.sendMessage({ type: 'MARGIN_DELETE', id });
      if (!response?.ok || !response.deleted) throw new Error(response?.error || 'Could not delete highlight.');
      if (activeHighlightId === id) activeHighlightId = null;
      await loadHighlights();
      if (!saved.length) setSidebarOpen(true);
    } catch (error) {
      lastDeletedId = previousUndoId;
      footerError = error?.message || 'Could not delete highlight.';
      button.disabled = false;
      await loadHighlights().catch(() => {});
    } finally {
      deletionBusy = false;
      updateDeleteFooter();
    }
  }

  undoDeleteButton.addEventListener('click', async () => {
    if (deletionBusy || !lastDeletedId) return;
    deletionBusy = true;
    const id = lastDeletedId;
    footerError = '';
    updateDeleteFooter();
    try {
      const response = await chrome.runtime.sendMessage({ type: 'MARGIN_RESTORE', id });
      if (!response?.ok || !response.restored) throw new Error(response?.error || 'Could not restore highlight.');
      lastDeletedId = null;
      await loadHighlights();
      setSidebarOpen(true);
    } catch (error) {
      footerError = error?.message || 'Could not restore highlight.';
    } finally {
      deletionBusy = false;
      updateDeleteFooter();
    }
  });

  function setSidebarOpen(open) {
    sidebarOpen = open && (saved.length > 0 || !!lastDeletedId);
    sidebarToggle.hidden = sidebarOpen;
    sidebarPanel.hidden = !sidebarOpen;
    if (sidebarOpen) closeSidebar.focus();
    else if (saved.length) sidebarToggle.focus();
  }

  function updateActiveIndicator() {
    const index = orderedHighlights.findIndex(item => item.id === activeHighlightId);
    positionText.textContent = index < 0
      ? `— / ${orderedHighlights.length}` : `${index + 1} / ${orderedHighlights.length}`;
    for (const [id, button] of sidebarEntries) {
      const active = id === activeHighlightId;
      button.classList.toggle("active", active);
      if (active) button.setAttribute("aria-current", "location");
      else button.removeAttribute("aria-current");
    }
  }

  function updateSidebar() {
    // Annotation storage notifies on every autosave. Do not replace a focused
    // textarea or reset its selection while a note is being composed.
    if (shadow.activeElement?.classList?.contains('note-input')) {
      updateDeleteFooter();return;
    }
    sidebarHost.hidden = saved.length === 0 && !lastDeletedId;
    updateDeleteFooter();
    if (!saved.length) {
      searchCount.textContent='0';
      orderedHighlights = [];
      sidebarEntries.clear();
      activeHighlightId = null;
      previous.disabled = next.disabled = true;
      positionText.textContent = '— / 0';
      sidebarItems.replaceChildren(ui('p', 'empty-page', 'No saved highlights on this page.'));
      if (lastDeletedId) {
        sidebarOpen = true;
        sidebarPanel.hidden = false;
        sidebarToggle.hidden = true;
      } else {
        sidebarOpen = false;
        sidebarPanel.hidden = true;
        sidebarToggle.hidden = false;
      }
      return;
    }
    const onPage = saved.map(item => ({ item, range: rendered.get(item.id) || null }));
    onPage.sort((a, b) => {
      if (a.range && b.range) return a.range.compareBoundaryPoints(Range.START_TO_START, b.range);
      if (a.range) return -1;
      if (b.range) return 1;
      return a.item.savedAt - b.item.savedAt;
    });
    const visibleEntries=onPage.filter(entry=>matchesSidebarQuery(entry.item));
    searchCount.textContent=searchQuery?`${visibleEntries.length} of ${onPage.length}`:`${onPage.length} saved`;
    orderedHighlights = visibleEntries.filter(entry => entry.range).map(entry => entry.item);
    if (!orderedHighlights.some(item => item.id === activeHighlightId)) activeHighlightId = null;
    sidebarToggle.replaceChildren(ui("span", "mark"),
      ui("span", "", `${saved.length} highlight${saved.length === 1 ? "" : "s"}`));
    previous.disabled = next.disabled = orderedHighlights.length === 0;
    sidebarEntries = new Map();
    const fragment = document.createDocumentFragment();
    visibleEntries.forEach((entry, index) => {
      const row=ui('div','entry');
      const button = ui("button", "item");
      button.type = "button";
      const stripe = ui('span','stripe');
      stripe.style.backgroundColor = COLORS[entry.item.color] || COLORS.yellow;
      button.append(stripe,ui("span", "num", String(index + 1).padStart(2, "0")));
      const body = ui("span");
      const preview = entry.item.quote.trim();
      const previewNode=ui('span','quote',preview);
      body.append(previewNode);
      if(searchQuery && normalizedQuery(entry.item.note).includes(searchQuery)
          && !normalizedQuery(preview).includes(searchQuery)){
        body.append(ui('span','search-match-note',matchedNoteSnippet(entry.item.note,searchQuery)));
      }
      if (preview.length > 220) {
        const more=ui('button','expand','More');more.type='button';
        more.setAttribute('aria-label','Expand saved passage');
        more.addEventListener('click',()=>{
          const open=previewNode.classList.toggle('expanded');
          more.textContent=open?'Less':'More';
          more.setAttribute('aria-expanded',String(open));
        });
        row.append(more);
      }
      if (!entry.range || !isRangeVisible(entry.range)) {
        body.append(ui("span", "missing", entry.item.sectionState?'Section closed — click to restore':'Passage not currently visible'));
      }
      button.addEventListener("click", () => focusHighlight(entry.item.id));
      button.append(body);
      row.prepend(button);
      const removeButton = ui('button', 'delete-highlight', '×');
      removeButton.type = 'button';
      removeButton.title = 'Delete highlight';
      removeButton.setAttribute('aria-label', 'Delete highlight: ' + preview.slice(0, 70));
      removeButton.addEventListener('click', event => {
        event.stopPropagation();
        deleteSidebarHighlight(entry.item.id, removeButton);
      });
      const actions=ui('div','entry-actions');
      row.append(removeButton,actions);
      addNoteEditor(entry,row,actions);
      addColorEditor(entry,actions);
      fragment.append(row);
      sidebarEntries.set(entry.item.id, button);
    });
    if(searchQuery && !visibleEntries.length){
      fragment.append(ui('p','empty-page','No saved passages match this search.'));
    }
    sidebarItems.replaceChildren(fragment);
    updateActiveIndicator();
  }

  function jumpRelative(direction) {
    if (!orderedHighlights.length) return;
    const current = orderedHighlights.findIndex(item => item.id === activeHighlightId);
    const nextIndex = current < 0
      ? (direction > 0 ? 0 : orderedHighlights.length - 1)
      : (current + direction + orderedHighlights.length) % orderedHighlights.length;
    focusHighlight(orderedHighlights[nextIndex].id);
  }

  sidebarToggle.addEventListener("click", () => setSidebarOpen(true));
  closeSidebar.addEventListener("click", () => setSidebarOpen(false));
  previous.addEventListener("click", () => jumpRelative(-1));
  next.addEventListener("click", () => jumpRelative(1));
  shadow.addEventListener("keydown", event => {
    if (event.key === "Escape" && sidebarOpen && event.target!==searchInput
        && !event.target?.classList?.contains('note-input')) {
      if(colorOpenId){colorOpenId=null;updateSidebar();}
      else setSidebarOpen(false);
    }
  });

  // A DOM Range can be anchored perfectly while its owner panel is hidden.
  // Store a semantic navigation hint alongside the existing DOM/text anchors.
  const safeCssId = id => { try {return CSS.escape(id);}catch{return '';}};
  function safeSelectorFor(element) {
    if (!element || element.nodeType !== Node.ELEMENT_NODE) return '';
    if (element.id && element.id.length<=180) return '#'+safeCssId(element.id);
    for (const attr of ['aria-controls','data-bs-target','data-target','href']) {
      const value=element.getAttribute(attr);
      if(value && value.length<180 && (!attr.includes('href') || value.startsWith('#'))) {
        return element.tagName.toLowerCase()+'['+attr+'="'+CSS.escape(value)+'"]';
      }
    }
    return '';
  }
  function meaningfulHeading(element) {
    const headings=[...document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"]')];
    const target=element instanceof Element?element:element?.parentElement;
    if(!target)return '';
    // Nearest preceding visible heading in reading order, excluding unrelated sidebar UI.
    let heading='';
    for(const item of headings){
      if(item.closest('#margin-highlight-sidebar-root,#margin-floating-toolbar'))continue;
      const relation=item.compareDocumentPosition(target);
      if(item===target || relation & Node.DOCUMENT_POSITION_FOLLOWING) {
        if(item.getClientRects().length)heading=item.textContent.trim().replace(/\s+/g,' ').slice(0,140);
      }
    }
    return heading;
  }
  function navigationContext(range) {
    const starting=range.startContainer.nodeType===1?range.startContainer:range.startContainer.parentElement;
    if(!starting)return null;
    const panel=starting.closest('[role="tabpanel"],[aria-labelledby],.tab-pane,.accordion-collapse,.elementor-tab-content,[data-tab-content],details,[role="region"]');
    let control=null;
    if(panel?.getAttribute('aria-labelledby'))control=document.getElementById(panel.getAttribute('aria-labelledby'));
    if(!control && panel?.id) {
      const selectors=['[aria-controls="'+CSS.escape(panel.id)+'"]',
        '[data-bs-target="#'+CSS.escape(panel.id)+'"]','[data-target="#'+CSS.escape(panel.id)+'"]',
        '[href="#'+CSS.escape(panel.id)+'"]'];
      for(const selector of selectors){try {control=document.querySelector(selector);if(control)break;}catch{}}
    }
    const sectionLabel=meaningfulHeading(starting);
    const tabLabel=(control?.textContent||'').trim().replace(/\s+/g,' ').slice(0,130);
    const hash=location.hash&&location.hash.length<180?location.hash:'';
    const state={
      hash, heading:sectionLabel, sectionLabel,
      panelId:panel?.id?.slice(0,180)||'',panelSelector:safeSelectorFor(panel),
      controlLabel:tabLabel,controlSelector:safeSelectorFor(control),tabLabel
    };
    // Document position may coincide across two different panels rendered on the same URL.
    state.key=[state.panelId,state.controlLabel,state.heading,state.hash].filter(Boolean).join('|').slice(0,300);
    return Object.values(state).some(Boolean)?state:null;
  }
  function isRangeVisible(range) {
    if(!range)return false;
    const ancestor=range.commonAncestorContainer.nodeType===1?range.commonAncestorContainer:range.commonAncestorContainer.parentElement;
    if(ancestor?.closest('[hidden],[inert],[aria-hidden="true"]'))return false;
    for(let element=ancestor; element&&element!==document.body; element=element.parentElement){
      if(getComputedStyle(element).visibility==='hidden')return false;
    }
    for(const rect of range.getClientRects())if(rect.width>0&&rect.height>0)return true;
    return false;
  }
  function findPanel(state) {
    if(!state)return null;
    if(state.panelId) {const panel=document.getElementById(state.panelId);if(panel)return panel;}
    if(state.panelSelector) {try {return document.querySelector(state.panelSelector);}catch{}}
    return null;
  }
  function findControl(state) {
    if(!state)return null;
    if(state.controlSelector) {try {const found=document.querySelector(state.controlSelector);if(found)return found;}catch{}}
    const panelId=state.panelId;
    if(panelId) {
      const candidates=[...document.querySelectorAll('button,[role="tab"],[aria-controls],summary,a[href^="#"],[data-bs-target],[data-target]')];
      const controls=candidates.filter(el=>el.getAttribute('aria-controls')===panelId ||
        el.getAttribute('data-bs-target')==='#'+panelId || el.getAttribute('data-target')==='#'+panelId ||
        el.getAttribute('href')==='#'+panelId);
      if(controls.length===1)return controls[0];
    }
    const label=(state.controlLabel||state.tabLabel||'').trim().toLowerCase();
    if(label) {
      const options=[...document.querySelectorAll('button,[role="tab"],summary,[aria-expanded],a[href^="#"]')]
        .filter(el=>el.textContent.trim().replace(/\s+/g,' ').toLowerCase()===label&&el.getClientRects().length);
      if(options.length===1)return options[0];
    }
    return null;
  }
  function revealNativeState(state) {
    if(!state)return false;
    let changed=false;
    const panel=findPanel(state);
    if(panel?.closest('details:not([open])')) {
      panel.closest('details:not([open])').open=true;changed=true;
    }
    if(panel?.hidden && panel.matches('details')) {panel.open=true;changed=true;}
    const control=findControl(state);
    if(control && !control.closest('[hidden],[inert]')) {
      const selected=control.getAttribute('aria-selected')==='true' ||
        control.getAttribute('aria-expanded')==='true' ||
        control.classList.contains('active') || control.classList.contains('selected');
      const panelHidden=panel && !(panel.getClientRects().length>0);
      if(panelHidden || !selected && (control.matches('[role="tab"]') || control.hasAttribute('aria-expanded'))) {
        control.click();changed=true;
      }
    }
    // Hash navigation is meaningful on some pages, but don't force it unless it
    // addresses an actual element. Most Margin URLs intentionally omit fragments.
    if(state.hash && location.hash!==state.hash) {
      let hashId=state.hash.slice(1);
      try {hashId=decodeURIComponent(hashId);} catch{}
      const target=document.getElementById(hashId);
      if(target && target.getClientRects().length) {history.replaceState(history.state,'',location.pathname+location.search+state.hash);changed=true;}
    }
    return changed;
  }
  async function restorePanelAndFocus(id,attempt=0) {
    if(restorationBusy && attempt===0)return;
    if(attempt===0)restorationBusy=true;
    const item=saved.find(h=>h.id===id);
    if(!item){restorationBusy=false;return;}
    const first=rendered.get(id);
    if(!isRangeVisible(first)) revealNativeState(item.sectionState);
    // A tab click can asynchronously mount the relevant text.
    const candidate=rendered.get(id);
    if(isRangeVisible(candidate)) {
      pendingFocusId=null;restorationBusy=false;
      focusHighlight(id,0,true);return;
    }
    if(attempt>=36){restorationBusy=false;pendingFocusId=null;updateSidebar();return;}
    setTimeout(()=>{
      loadHighlights().then(()=>restorePanelAndFocus(id,attempt+1)).catch(()=>{restorationBusy=false;});
    },320);
  }
  const systemLight = matchMedia('(prefers-color-scheme: light)');
  let settingsRevision = 0;
  async function applyReaderSettings() {
    const revision = ++settingsRevision;
    try {
      const data=await chrome.storage.local.get(SETTINGS_KEY);
      if (revision !== settingsRevision) return;
      const settings=data[SETTINGS_KEY]||{};
      readerTheme=settings.theme==='light'?'light':settings.theme==='dark'?'dark':
        systemLight.matches?'light':'dark';
      sidebarPosition=settings.sidebarPosition==='left'?'left':'right';
      sidebarHost.dataset.theme=readerTheme;
      triggerHost.dataset.theme=readerTheme;
      sidebarHost.dataset.position=sidebarPosition;
    }catch{}
  }
  applyReaderSettings();
  systemLight.addEventListener('change', () => {
    applyReaderSettings();
    // Older browsers can still update the toolbar from the visible tab.
    if (!document.hidden && chrome.runtime?.id) {
      chrome.runtime.sendMessage({type:'MARGIN_SCHEME_HINT',light:systemLight.matches}).catch(()=>{});
    }
  });
  const pathTo = (node) => {
    const path = [];
    while (node && node !== document.body) {
      const parent = node.parentNode;
      if (!parent) return null;
      path.unshift(Array.prototype.indexOf.call(parent.childNodes, node));
      node = parent;
    }
    return node === document.body ? path : null;
  };

  const fromPath = (path) => {
    let node = document.body;
    if (!Array.isArray(path)) return null;
    for (const index of path) {
      if (!Number.isInteger(index) || index < 0) return null;
      node = node?.childNodes[index];
      if (!node) return null;
    }
    return node;
  };

  function textIndexBefore(node, offset) {
    const preceding = document.createRange();
    preceding.selectNodeContents(document.body);
    preceding.setEnd(node, offset);
    return preceding.toString().length;
  }

  function selectedPayload(range) {
    if (!document.body.contains(range.startContainer) || !document.body.contains(range.endContainer)) return null;
    const startPath = pathTo(range.startContainer);
    const endPath = pathTo(range.endContainer);
    if (!startPath || !endPath) return null;
    const startOffset = textIndexBefore(range.startContainer, range.startOffset);
    const quote = range.toString();
    const full = document.body.textContent || "";
    const sectionState=navigationContext(range);
    return {
      url: pageUrl(), title: document.title || location.hostname, quote,
      prefix: full.slice(Math.max(0, startOffset - 70), startOffset),
      suffix: full.slice(startOffset + quote.length, startOffset + quote.length + 70),
      startPath, endPath, startOffset,
      startNodeOffset: range.startOffset,
      endNodeOffset: range.endOffset,
      sectionState,
      section:sectionState?.heading||'' 
    };
  }

  function hideTrigger() {
    triggerHost.style.setProperty("display", "none", "important");
    selectedRange = null;
  }

  function showTriggerFromSelection() {
    const selection = window.getSelection();
    if (!selection?.rangeCount || selection.isCollapsed || !selection.toString().trim()) {
      hideTrigger(); return;
    }
    const range = selection.getRangeAt(0);
    const editable = range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
      ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
    if (!editable || editable.closest("input, textarea, select, [contenteditable], #margin-highlight-trigger")) {
      hideTrigger(); return;
    }
    if (!document.body.contains(range.startContainer) || !document.body.contains(range.endContainer)) {
      hideTrigger(); return;
    }
    selectedRange = range.cloneRange();
    const rects = [...selectedRange.getClientRects()];
    const last = rects[rects.length - 1];
    if (!last) { hideTrigger(); return; }
    triggerHost.style.setProperty("display", "block", "important");
    const left = Math.max(8, Math.min(innerWidth - triggerHost.offsetWidth - 8, last.left));
    const top = last.bottom + 10 + 52 > innerHeight
      ? Math.max(8, last.top - 52) : last.bottom + 10;
    triggerHost.style.setProperty("left", `${left}px`, "important");
    triggerHost.style.setProperty("top", `${top}px`, "important");
  }

  // Different sites and input devices complete selections differently. Listen to
  // both completed gestures and selection changes instead of relying on mouseup alone.
  function scheduleSelectionCheck(delay = 40) {
    clearTimeout(selectionTimer);
    selectionTimer = setTimeout(showTriggerFromSelection, delay);
  }
  document.addEventListener("mouseup", (event) => {
    if (event.target !== triggerHost) scheduleSelectionCheck(20);
  });
  document.addEventListener("pointerup", (event) => {
    if (event.target !== triggerHost) scheduleSelectionCheck(20);
  });
  document.addEventListener("touchend", () => scheduleSelectionCheck(30), { passive: true });
  document.addEventListener("selectionchange", () => scheduleSelectionCheck(80));
  document.addEventListener("keyup", (event) => {
    if (event.key === "Shift" || event.key.startsWith("Arrow")) scheduleSelectionCheck(20);
  });
  document.addEventListener("mousedown", (event) => {
    if (event.target !== triggerHost) hideTrigger();
  });
  window.addEventListener("scroll", () => triggerHost.style.setProperty("display", "none", "important"), { passive: true });

  async function saveSelection(range,color='yellow') {
    if (!range || range.collapsed || !range.toString().trim()) return { ok: false, error: "Select some text first." };
    let payload;
    try { payload = selectedPayload(range); }
    catch (error) { return { ok: false, error: error.message || "Unable to read this selection." }; }
    if (!payload || !payload.quote.trim()) return { ok: false, error: "Selection is outside the article." };
    payload.color = color;
    // Capture the pre-save state before storage change listeners can race us.
    const firstOnPage = saved.length === 0;
    const answer = await chrome.runtime.sendMessage({ type: "MARGIN_SAVE", payload });
    if (!answer?.ok) throw new Error(answer?.error || "Could not save");
    // Update the local page immediately from the confirmed save response.
    // A simultaneous chrome.storage.onChanged event may trigger competing
    // asynchronous reads; navigation must not wait for that second read.
    if (answer.highlight && answer.highlight.url === pageUrl()) {
      saved=[...saved.filter(h=>h.id!==answer.highlight.id),answer.highlight];
      paint();
      if (firstOnPage) setSidebarOpen(true);
      activeHighlightId=answer.highlight.id;
      updateActiveIndicator();
    } else await loadHighlights();
    window.getSelection()?.removeAllRanges();
    return answer;
  }

  for (const [color, button] of colorButtons) {
    button.addEventListener('click', async () => {
      if (!selectedRange || button.disabled) return;
      for (const b of colorButtons.values()) b.disabled = true;
      let savedSuccessfully=false;
      try {
        const result=await saveSelection(selectedRange,color);
        if (!result?.ok) throw Error(result?.error||'Unable to save selection.');
        savedSuccessfully=true;
      } catch (error) {
        console.warn('Margin: unable to save highlight',error);
        label.textContent='SAVE FAILED';
        label.title=error?.message||'Could not save highlight';
        setTimeout(()=>{label.textContent='MARK';label.title='';},3200);
      } finally {
        for (const b of colorButtons.values()) b.disabled = false;
        if (savedSuccessfully) hideTrigger();
      }
    });
  }

  function directRange(item) {
    try {
      const startNode = fromPath(item.startPath);
      const endNode = fromPath(item.endPath);
      if (!startNode || !endNode) return null;
      const r = document.createRange();
      r.setStart(startNode, item.startNodeOffset);
      r.setEnd(endNode, item.endNodeOffset);
      return r.toString() === item.quote ? r : null;
    } catch { return null; }
  }

  function fallbackRange(item, root=document.body, textCache=null) {
    // Quote reattachment handles small DOM changes. Duplicate text is disambiguated
    // by nearby text and the original character offset.
    // Build each root's text index just once per paint cycle, even when dozens
    // of highlights need quote fallback on the same long article.
    let textIndex=textCache?.get(root);
    if (!textIndex) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          const parent = node.parentElement;
          return parent?.closest("script, style, noscript, template, svg, #margin-highlight-sidebar-root, #margin-floating-toolbar")
            ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
        }
      });
      const nodes=[];
      let joined="";
      for(let text=walker.nextNode(); text; text=walker.nextNode()) {
        nodes.push({node:text,start:joined.length,end:joined.length+text.length});
        joined+=text.textContent;
      }
      textIndex={nodes,joined};
      textCache?.set(root,textIndex);
    }
    const {nodes,joined}=textIndex;
    if (!joined || !item.quote) return null;
    let found = joined.indexOf(item.quote);
    if (found === -1) return null;
    const candidates = [];
    while (found !== -1 && candidates.length < 150) {
      const left = joined.slice(Math.max(0, found - (item.prefix?.length || 0)), found);
      const right = joined.slice(found + item.quote.length, found + item.quote.length + (item.suffix?.length || 0));
      let score = -Math.abs(found - (item.startOffset >= 0 ? item.startOffset : found)) / 2000;
      if (item.prefix && left === item.prefix) score += 10;
      if (item.suffix && right === item.suffix) score += 10;
      candidates.push({ found, score });
      found = joined.indexOf(item.quote, found + 1);
    }
    candidates.sort((a, b) => b.score - a.score);
    const index = candidates[0].found;
    const start = nodes.find(n => n.end > index);
    const end = nodes.find(n => n.end >= index + item.quote.length);
    if (!start || !end) return null;
    const r = document.createRange();
    try {
      r.setStart(start.node, index - start.start);
      r.setEnd(end.node, index + item.quote.length - end.start);
      return r.toString() === item.quote ? r : null;
    } catch { return null; }
  }

  function paint() {
    rendered = new Map();
    const groups = Object.fromEntries(Object.keys(COLORS).map(key=>[key,[]]));
    const textCache=new Map();
    for (const item of saved) {
      const sectionRoot=findPanel(item.sectionState);
      let range=directRange(item);
      if(range && sectionRoot && !sectionRoot.contains(range.commonAncestorContainer))range=null;
      range=range || fallbackRange(item,sectionRoot||document.body,textCache);
      if (range) {
        groups[Object.hasOwn(groups,item.color)?item.color:'yellow'].push(range);
        rendered.set(item.id,range);
      }
    }
    CSS.highlights.delete('margin-saved');
    for (const color of Object.keys(COLORS)) {
      CSS.highlights.delete('margin-'+color);
      if (marksVisible && groups[color].length)
        CSS.highlights.set('margin-'+color,new Highlight(...groups[color]));
    }
    updateSidebar();
  }

  async function loadHighlights() {
    const requestedVersion = ++highlightLoadVersion;
    const requestedUrl = pageUrl();
    const data = await chrome.storage.local.get(STORE_KEY);
    // Ignore a stale read if a newer save/recolor or SPA navigation began first.
    if (requestedVersion !== highlightLoadVersion || requestedUrl !== pageUrl()) return;
    saved = (Array.isArray(data[STORE_KEY]) ? data[STORE_KEY] : []).filter(h => h.url === requestedUrl);
    if(requestedUrl!==lastSearchPageUrl){lastSearchPageUrl=requestedUrl;resetPageSearch();}
    paint();
  }

  function focusHighlight(id, attempts = 0, alreadyRevealed = false) {
    const range = rendered.get(id);
    if (!isRangeVisible(range) && !alreadyRevealed) {
      pendingFocusId=id;
      restorePanelAndFocus(id);return;
    }
    if (!range) return;
    const rect = range.getBoundingClientRect();
    if (rect.width || rect.height) {
      activeHighlightId = id;
      updateActiveIndicator();
      sidebarEntries.get(id)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      window.scrollTo({ top: window.scrollY + rect.top - innerHeight * .35, behavior: "smooth" });
      CSS.highlights.delete(FOCUS_NAME);
      CSS.highlights.set(FOCUS_NAME, new Highlight(range));
      clearTimeout(focusTimer);
      focusTimer = setTimeout(() => CSS.highlights.delete(FOCUS_NAME), 1800);
    }
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && Object.hasOwn(changes, STORE_KEY)) loadHighlights();
    if (area === "local" && Object.hasOwn(changes, SETTINGS_KEY)) applyReaderSettings();
  });
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message?.type === "MARGIN_PING") {
      reply({ ok: true, version: chrome.runtime.getManifest().version, url: pageUrl(), floatingToolbarReady: !!triggerHost });
      return;
    }
    if (message?.type === "MARGIN_SAVE_SELECTION") {
      const current = window.getSelection();
      const range = selectedRange || (current?.rangeCount ? current.getRangeAt(0).cloneRange() : null);
      saveSelection(range,message.color||'yellow').then(reply, error => reply({ ok: false, error: error.message || "Could not save." }));
      return true;
    }
    if (message?.type === "MARGIN_FOCUS") {
      loadHighlights().then(() => focusHighlight(message.id));
      reply({ ok: true });
    }
  });

  // Reapply when late-loading sites replace article text.
  function isOwnMutation(mutation) {
    const isUiNode = node => node === triggerHost || triggerHost.contains(node) ||
      node === sidebarHost || sidebarHost.contains(node);
    if (isUiNode(mutation.target)) return true;
    if (mutation.type === "childList" && mutation.target === document.body) {
      const changed = [...mutation.addedNodes, ...mutation.removedNodes];
      return changed.length > 0 && changed.every(isUiNode);
    }
    return false;
  }
  const observer = new MutationObserver(mutations => {
    if (mutations.every(isOwnMutation)) return;
    clearTimeout(rerenderTimer);
    rerenderTimer = setTimeout(()=>{
      paint();
      if(pendingFocusId && !restorationBusy)restorePanelAndFocus(pendingFocusId);
    }, 350);
  });
  observer.observe(document.body, { childList: true, characterData: true, subtree: true });

  // Supported single-page applications can change paths without full reload.
  let trackedUrl = pageUrl();
  window.addEventListener('popstate', () => { if (trackedUrl!==pageUrl()) { trackedUrl=pageUrl(); loadHighlights(); } });
  window.addEventListener('hashchange', () => { if (trackedUrl!==pageUrl()) { trackedUrl=pageUrl(); loadHighlights(); } });
  setInterval(() => { if (trackedUrl!==pageUrl()) { trackedUrl=pageUrl(); loadHighlights(); } }, 1500);

  loadHighlights().then(async () => {
    try {
      const ready = await chrome.runtime.sendMessage({ type: "MARGIN_READY", systemLight:systemLight.matches });
      if (ready?.highlightId) { pendingFocusId=ready.highlightId;focusHighlight(ready.highlightId); }
    } catch { /* A background worker restart should not prevent highlighting. */ }
  });
})();
