'use strict';

(function () {
  if (customElements.get('eg-events')) { return; }

  var EVENTS_URL = 'https://erfindergeist.org/wp-json/erfindergeist/v2/events';
  var TAGS_URL   = 'https://share.erfindergeist.org/config/tags.json';
  var ICS_URL    = 'https://erfindergeist.org/wp-json/erfindergeist/v2/ics';
  var TIME_ZONE  = 'Europe/Berlin';
  var DAY_MS     = 86400000;
  var PAGE_SIZE  = 8; // list view: whole months are shown until at least this many events are visible

  // Labels, descriptions and places of the hashtags come from tags.json (GUI: tab "Tags").
  // Only what tags.json does not contain is kept here: icon and info page per tag key.
  // Tags without an entry get the calendar icon and no link.
  var TAG_EXTRAS = {
    offenewerkstatt: { icon: 'wrench',  url: 'https://werkstatt.erfindergeist.org' },
    repaircafe:      { icon: 'repair',  url: 'https://repaircafe.erfindergeist.org' },
    stammtisch:      { icon: 'message' },
    kreativtag:      { icon: 'palette', url: 'https://kreativ-tag.erfindergeist.org' },
    mobilitaetstag:  { icon: 'bike',    url: 'https://erfindergeist.org/mobilitaetstag' },
    'stadtbücherei': { url: 'https://buecherei.juelich.de/' }
  };
  var HOME_TAG   = 'awo';    // location tag of our own workshop
  var EXTERN_TAG = 'extern'; // somewhere else, without a location tag of its own
  var OTHER      = '*';      // events without a known description tag, can never be a hashtag

  var MAPS = [
    { label: 'OpenStreetMap', url: 'https://www.openstreetmap.org/search?query=' },
    { label: 'Google',        url: 'https://maps.google.com/?q=' },
    { label: 'Apple',         url: 'https://maps.apple.com/?q=' },
    { label: 'Bing',          url: 'https://bing.com/maps/default.aspx?where1=' },
    { label: 'Waze',          url: 'https://waze.com/ul?q=' }
  ];

  // Lucide-style stroke icons (inline, no dependency on lucide.min.js)
  var ICONS = {
    wrench:   '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    repair:   '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    message:  '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    palette:  '<path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.7 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1a1.6 1.6 0 0 1 1.6-1.7h2c3 0 5.6-2.5 5.6-5.5C22 6 17.5 2 12 2z"/>'
      + '<path d="M8 8h.01"/><path d="M13 6.5h.01"/><path d="M17 10h.01"/><path d="M6.5 12.5h.01"/>',
    bike:     '<circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><path d="M15 5h1l2.5 12.5"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>',
    calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    list:     '<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>',
    clock:    '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    pin:      '<path d="M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    down:     '<path d="m6 9 6 6 6-6"/>',
    prev:     '<path d="m15 18-6-6 6-6"/>',
    next:     '<path d="m9 18 6-6-6-6"/>',
    save:     '<path d="M8 2v4"/><path d="M16 2v4"/><path d="M21 13V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8"/><path d="M3 10h18"/><path d="M16 19h6"/><path d="M19 16v6"/>',
    alert:    '<path d="m21.7 18-8-14a2 2 0 0 0-3.5 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    rss:      '<path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/>'
  };

  var CSS_EVENTS = 'eg-events{'
    + 'display:block;'
    + '--ev-primary:var(--color-primary,#159989);'
    + '--ev-primary-rgb:var(--color-primary-rgb,21,153,137);'
    + '--ev-primary-dark:var(--color-primary-dark,#107c6f);'
    + '--ev-primary-light:var(--color-primary-light,#e6f5f3);'
    + '--ev-secondary:var(--color-secondary,#F9B338);'
    + '--ev-secondary-light:var(--color-secondary-light,#fef6e4);'
    + '--ev-surface:var(--color-surface,#ffffff);'
    + '--ev-text:var(--color-text,#1a2e2c);'
    + '--ev-muted:var(--color-text-muted,#4a6b67);'
    + '--ev-border:var(--color-border,#d0e8e4);'
    + '--ev-accent:var(--ev-primary-dark);' // accent for text and outlines, at least 4.5:1 on surface
    + '--ev-on-secondary:#1a2e2c;'          // dark in both themes, the yellow does not change
    + '}'
    + '[data-theme="dark"] eg-events{--ev-accent:var(--ev-muted);}'
    + '.eg-ev{container:eg-ev / inline-size;color:var(--ev-text);font-size:1rem;line-height:1.45;text-align:left;}'
    + '.eg-ev *,.eg-ev *::before,.eg-ev *::after{box-sizing:border-box;}'
    + '.eg-ev [hidden]{display:none !important;}'
    + '.eg-ev svg{width:1.1em;height:1.1em;flex-shrink:0;}'
    + '.eg-ev .eg-ev-sr{'
    + 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;'
    + 'clip-path:inset(50%);white-space:nowrap;'
    + '}'
    // Resets: stronger than element styles of the theme, weaker than the .eg-ev .eg-ev-* rules
    + 'eg-events .eg-ev a{color:var(--ev-accent);text-decoration:underline;text-underline-offset:.15em;}'
    + 'eg-events .eg-ev button{'
    + 'font:inherit;letter-spacing:normal;text-transform:none;color:inherit;background:none;'
    + 'border:0;border-radius:0;box-shadow:none;margin:0;padding:0;cursor:pointer;'
    + '}'
    + '.eg-ev a:focus-visible,.eg-ev button:focus-visible,.eg-ev [tabindex]:focus-visible{'
    + 'outline:3px solid var(--ev-accent);outline-offset:2px;'
    + '}'
    // Own lists only (with a class): must also win against theme rules like ".content-area ul ul li"
    + '.eg-ev ul[class],.eg-ev ul[class]>li{list-style:none;margin:0;}'
    + '.eg-ev ul[class]{padding:0;}'
    + 'eg-events .eg-ev h2,eg-events .eg-ev h3,eg-events .eg-ev h4,eg-events .eg-ev p{margin:0;padding:0;border:0;}'
    + 'eg-events .eg-ev p{font-size:inherit;line-height:inherit;color:inherit;}'

    // Toolbar: filter on the left, view switch on the right
    + '.eg-ev .eg-ev-bar{display:flex;flex-wrap:wrap-reverse;justify-content:space-between;align-items:center;gap:.75rem 1.5rem;margin-bottom:1.5rem;}'
    + '.eg-ev .eg-ev-filter{display:flex;flex-wrap:wrap;gap:.5rem;}'
    + '.eg-ev .eg-ev-chip{'
    + 'display:inline-flex;align-items:center;gap:.45em;min-height:2.4em;padding:.2em .85em .2em .3em;font-size:.9rem;'
    + 'background:var(--ev-surface);border:1.5px solid var(--ev-border);border-radius:2em;transition:border-color .2s,background .2s;'
    + '}'
    + '.eg-ev .eg-ev-chip-all{padding-left:.85em;}'
    + '.eg-ev .eg-ev-chip:hover{border-color:var(--ev-accent);}'
    + '.eg-ev .eg-ev-chip[aria-pressed="true"]{border-color:var(--ev-accent);background:var(--ev-primary-light);font-weight:700;box-shadow:inset 0 0 0 1px var(--ev-accent);}'
    + '.eg-ev .eg-ev-count{color:var(--ev-muted);font-weight:400;}'
    + '.eg-ev .eg-ev-switch{display:inline-flex;gap:.2rem;margin-left:auto;padding:.25rem;background:var(--ev-primary-light);border:1.5px solid var(--ev-border);border-radius:.8rem;}'
    + '.eg-ev .eg-ev-switch button{'
    + 'display:inline-flex;align-items:center;gap:.45em;min-height:2.5em;padding:.2em 1em;font-weight:600;font-size:.95rem;'
    + 'color:var(--ev-text);border-radius:.6rem;transition:background .2s,color .2s;'
    + '}'
    + '.eg-ev .eg-ev-switch button:hover{background:var(--ev-surface);}'
    + '.eg-ev .eg-ev-switch button[aria-pressed="true"]{background:var(--ev-primary-dark);color:#fff;}'

    // Category colors: band of the calendar leaf, icon bubble, calendar entry (always combined with an icon or text)
    + '.eg-ev .eg-ev-c-offenewerkstatt{--cat-bg:var(--ev-primary-dark);--cat-fg:#fff;}'
    + '.eg-ev .eg-ev-c-repaircafe{--cat-bg:var(--ev-secondary);--cat-fg:var(--ev-on-secondary);}'
    + '.eg-ev .eg-ev-c-stammtisch{--cat-bg:var(--ev-text);--cat-fg:var(--ev-surface);}'
    + '.eg-ev .eg-ev-c-kreativtag{--cat-bg:var(--ev-secondary-light);--cat-fg:var(--ev-text);}'
    + '.eg-ev .eg-ev-c-mobilitaetstag{--cat-bg:var(--ev-primary-light);--cat-fg:var(--ev-text);}'
    + '.eg-ev .eg-ev-c-other{--cat-bg:var(--ev-border);--cat-fg:var(--ev-text);}'
    + '.eg-ev .eg-ev-bubble{display:inline-flex;align-items:center;justify-content:center;width:1.9em;height:1.9em;border-radius:50%;background:var(--cat-bg);color:var(--cat-fg);}'

    // List
    + '.eg-ev .eg-ev-month{'
    + 'display:flex;align-items:center;gap:.7em;margin:2rem 0 .8rem;'
    + 'font-size:1.25rem;font-weight:700;line-height:1.3;color:var(--ev-accent);'
    + '}'
    + '.eg-ev .eg-ev-month::after{content:"";flex:1;height:2px;border-radius:2px;background:linear-gradient(90deg,rgba(var(--ev-primary-rgb),.45),transparent);}'
    + '.eg-ev .eg-ev-panel small,.eg-ev .eg-ev-month small{font-size:.8rem;font-weight:400;color:var(--ev-muted);}'
    + '.eg-ev section:first-child>.eg-ev-month{margin-top:0;}'
    + '.eg-ev .eg-ev-list{display:grid;gap:.7rem;container:eg-ev-list / inline-size;}'
    + '.eg-ev .eg-ev-item{'
    + 'position:relative;display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:0 1.1rem;padding:.7rem 1rem .7rem .7rem;'
    + 'background:var(--ev-surface);border:1.5px solid var(--ev-border);border-radius:.9rem;transition:border-color .2s,box-shadow .2s;'
    + '}'
    + '.eg-ev .eg-ev-item:hover{border-color:var(--ev-primary);box-shadow:0 4px 16px rgba(var(--ev-primary-rgb),.16);}'
    + '.eg-ev .eg-ev-item.is-next{border-color:var(--ev-primary);border-width:2px;background:linear-gradient(100deg,var(--ev-primary-light),var(--ev-surface) 60%);}'
    + '.eg-ev .eg-ev-leaf{'
    + 'align-self:start;width:4.1rem;overflow:hidden;text-align:center;line-height:1.1;'
    + 'background:var(--ev-surface);border:1.5px solid var(--ev-border);border-radius:.65rem;'
    + '}'
    + '.eg-ev .eg-ev-leaf span{display:block;}'
    + '.eg-ev .eg-ev-leaf-month{padding:.28rem 0;font-size:.78rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;background:var(--cat-bg);color:var(--cat-fg);}'
    + '.eg-ev .eg-ev-leaf-day{padding-top:.22rem;font-size:1.75rem;font-weight:800;font-variant-numeric:tabular-nums;}'
    + '.eg-ev .eg-ev-leaf-week{padding-bottom:.32rem;font-size:.78rem;color:var(--ev-muted);}'
    + '.eg-ev .eg-ev-main{min-width:0;}'
    + '.eg-ev .eg-ev-title{font-size:1.15rem;font-weight:700;line-height:1.3;color:var(--ev-text);}'
    + '.eg-ev .eg-ev-title button{text-align:left;font-weight:inherit;overflow-wrap:anywhere;}'
    // The whole row is the click area of the button, details sit above it
    + '.eg-ev .eg-ev-title button::after{content:"";position:absolute;inset:0;border-radius:.8rem;}'
    + '.eg-ev .eg-ev-title button:focus-visible{outline:0;}'
    + '.eg-ev .eg-ev-title button:focus-visible::after{outline:3px solid var(--ev-accent);outline-offset:2px;}'
    + '.eg-ev .is-cancelled .eg-ev-title button{text-decoration:line-through;}'
    + '.eg-ev .eg-ev-meta{display:flex;flex-wrap:wrap;gap:.15rem 1.1rem;margin-top:.25rem;font-size:.95rem;color:var(--ev-muted);}'
    + '.eg-ev .eg-ev-meta>span:not(.eg-ev-sr){display:inline-flex;align-items:center;gap:.4em;}'
    + '.eg-ev .eg-ev-meta strong{color:var(--ev-text);font-weight:600;}'
    + '.eg-ev .eg-ev-side{display:flex;align-items:center;gap:.7rem;}'
    + '.eg-ev .eg-ev-pills{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:.35rem;}'
    + '.eg-ev .eg-ev-pill{padding:.15em .7em;font-size:.8rem;font-weight:600;white-space:nowrap;color:var(--ev-text);background:var(--ev-primary-light);border-radius:2em;}'
    + '.eg-ev .eg-ev-pill-strong{background:var(--ev-secondary);color:var(--ev-on-secondary);}'
    + '.eg-ev .eg-ev-pill-place{background:var(--ev-secondary-light);box-shadow:inset 0 0 0 1.5px var(--ev-secondary);}'
    + '.eg-ev .eg-ev-chevron{display:flex;font-size:1.2rem;color:var(--ev-accent);transition:transform .2s;}'
    + '.eg-ev .is-open .eg-ev-chevron{transform:rotate(180deg);}'

    // Details
    + '.eg-ev .eg-ev-details{position:relative;grid-column:1 / -1;display:grid;gap:.8rem;margin-top:.8rem;'
    + 'padding:.9rem .3rem .3rem;border-top:1.5px dashed var(--ev-border);font-size:.95rem;overflow-wrap:anywhere;}'
    + '.eg-ev .eg-ev-desc>*+*{margin-top:.5em;}'
    + '.eg-ev .eg-ev-desc ul,.eg-ev .eg-ev-desc ol{margin:.5em 0;padding-left:1.4em;}'
    + '.eg-ev .eg-ev-desc ul{list-style:disc;}'
    + '.eg-ev .eg-ev-note{display:flex;gap:.6em;padding:.7em .9em;background:var(--ev-secondary-light);border-left:.3rem solid var(--ev-secondary);border-radius:.4rem;}'
    + '.eg-ev .eg-ev-note svg{margin-top:.2em;}'
    + '.eg-ev .eg-ev-maps{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem .9rem;}'
    + '.eg-ev .eg-ev-maps a{padding:.15em 0;}'
    + '.eg-ev .eg-ev-foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.6rem;}'
    + '.eg-ev .eg-ev-tags{display:flex;flex-wrap:wrap;gap:.35rem;font-size:.8rem;}'
    + '.eg-ev .eg-ev-tags li{margin:0;padding:.1em .6em;border:1px solid var(--ev-primary);border-radius:.4rem;}'
    + '.eg-ev .eg-ev-btn{'
    + 'display:inline-flex;align-items:center;justify-content:center;gap:.5em;min-height:2.6em;padding:.3em 1.1em;font-weight:600;'
    + 'color:var(--ev-accent);background:var(--ev-surface);border:1.5px solid var(--ev-accent);border-radius:.6rem;transition:background .2s;'
    + '}'
    + '.eg-ev .eg-ev-btn:hover{background:var(--ev-primary-light);}'
    + '.eg-ev .eg-ev-more{display:flex;width:100%;margin-top:1.5rem;}'

    // Calendar: month ribbon
    + '.eg-ev .eg-ev-ribbon{position:relative;display:flex;gap:.4rem;margin-bottom:1.5rem;padding:.3rem;overflow-x:auto;}'
    + '.eg-ev .eg-ev-ribbon button{'
    + 'flex:1 0 3.9rem;display:flex;flex-direction:column;align-items:center;gap:.1rem;padding:.45rem .2rem .55rem;line-height:1.2;'
    + 'background:var(--ev-surface);border:1.5px solid var(--ev-border);border-radius:.7rem;transition:border-color .2s;'
    + '}'
    + '.eg-ev .eg-ev-ribbon button:hover{border-color:var(--ev-accent);}'
    + '.eg-ev .eg-ev-ribbon b{font-size:.95rem;font-weight:700;}'
    + '.eg-ev .eg-ev-ribbon small{font-size:.72rem;color:var(--ev-muted);}'
    + '.eg-ev .eg-ev-ribbon button[aria-pressed="true"]{background:var(--ev-primary-dark);border-color:var(--ev-primary-dark);color:#fff;}'
    + '.eg-ev .eg-ev-ribbon button[aria-pressed="true"] small{color:#fff;}'
    + '.eg-ev .eg-ev-dots{display:flex;gap:3px;height:6px;margin-top:.25rem;}'
    + '.eg-ev .eg-ev-dots i{width:6px;height:6px;border-radius:50%;background:var(--ev-primary);}'
    + '.eg-ev [aria-pressed="true"] .eg-ev-dots i{background:var(--ev-secondary);}'

    // Calendar: month grid
    + '.eg-ev .eg-ev-cal{display:grid;gap:1.5rem;align-items:start;}'
    + '.eg-ev .eg-ev-nav{display:flex;align-items:center;gap:.5rem;margin-bottom:.8rem;}'
    + '.eg-ev .eg-ev-nav h2{flex:1;font-size:1.4rem;font-weight:700;line-height:1.3;color:var(--ev-accent);}'
    + '.eg-ev .eg-ev-nav button{display:flex;align-items:center;justify-content:center;width:2.75rem;height:2.75rem;'
    + 'font-size:1.2rem;color:var(--ev-accent);border:1.5px solid var(--ev-border);border-radius:50%;}'
    + '.eg-ev .eg-ev-nav button:hover{background:var(--ev-primary-light);}'
    + '.eg-ev .eg-ev-nav button[aria-disabled="true"]{opacity:.4;cursor:default;background:none;}'
    + '.eg-ev .eg-ev-grid{width:100%;margin:0;border:0;border-collapse:separate;border-spacing:.25rem;table-layout:fixed;}'
    + '.eg-ev .eg-ev-grid th{padding:.3rem 0;border:0;background:none;text-align:center;font-size:.85rem;font-weight:600;color:var(--ev-muted);}'
    + '.eg-ev .eg-ev-grid td{padding:0;border:0;background:none;vertical-align:top;}'
    // Fixed height: all weeks stay equally high, no matter how many events a day has
    + '.eg-ev .eg-ev-day{display:flex;flex-direction:column;align-items:center;gap:.2rem;width:100%;height:3.25rem;'
    + 'padding:.3rem .15rem;border:1.5px solid transparent;border-radius:.6rem;font-size:.95rem;}'
    + '.eg-ev span.eg-ev-day{color:var(--ev-muted);}'
    + '.eg-ev .eg-ev-grid td:not(:empty) .eg-ev-day{border-color:var(--ev-border);}'
    + '.eg-ev .eg-ev-grid .is-past .eg-ev-day{border-color:transparent;}'
    + '.eg-ev button.eg-ev-day{background:var(--ev-primary-light);font-weight:700;transition:box-shadow .2s;}'
    // Several events: the day looks like a stack of paper
    + '.eg-ev button.eg-ev-day.is-stack{box-shadow:2px 2px 0 -.5px var(--ev-surface),3px 3px 0 0 var(--ev-accent);}'
    + '.eg-ev button.eg-ev-day:hover{box-shadow:0 0 0 2px var(--ev-primary);}'
    + '.eg-ev button.eg-ev-day[aria-pressed="true"]{box-shadow:0 0 0 2.5px var(--ev-accent);background:var(--ev-surface);}'
    + '.eg-ev .eg-ev-num{display:inline-flex;align-items:center;justify-content:center;min-width:1.7em;height:1.7em;border-radius:50%;}'
    + '.eg-ev .is-today .eg-ev-num{background:var(--ev-secondary);color:var(--ev-on-secondary);font-weight:700;}'
    + '.eg-ev .eg-ev-entries{display:flex;justify-content:center;align-items:center;gap:3px;width:100%;}'
    // Narrow container: entries are dots, their text stays available for screen readers
    + '.eg-ev .eg-ev-entry{position:relative;display:flex;flex-shrink:0;width:.7rem;height:.7rem;border:1px solid var(--ev-muted);border-radius:50%;background:var(--cat-bg);color:var(--cat-fg);}'
    + '.eg-ev .eg-ev-entry>span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);}'
    + '.eg-ev .is-stack .eg-ev-entry{width:.55rem;height:.55rem;}'
    + '.eg-ev .eg-ev-entry.is-extra{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);}'
    + '.eg-ev .eg-ev-rest{font-size:.7rem;line-height:1;}'
    + '.eg-ev .eg-ev-rest span{display:none;}'
    + '.eg-ev .eg-ev-entry b{font-weight:inherit;}'
    + '.eg-ev .eg-ev-entry.is-cancelled{text-decoration:line-through;}'
    + '.eg-ev .eg-ev-panel h3{margin-bottom:.8rem;font-size:1.1rem;font-weight:700;line-height:1.3;color:var(--ev-text);}'
    // Day panel: schedule of a day with several events, one lane per event
    + '.eg-ev .eg-ev-plan{position:relative;display:grid;gap:4px;margin-bottom:.8rem;padding:1.6rem 0 .5rem;font-size:.75rem;}'
    + '.eg-ev .eg-ev-tick{position:absolute;top:0;bottom:0;padding-left:.3em;border-left:1px solid var(--ev-border);color:var(--ev-muted);line-height:1.3;}'
    + '.eg-ev .eg-ev-lane{position:relative;display:flex;align-items:center;gap:.35em;min-width:1.7rem;height:1.6rem;padding:0 .45em;'
    + 'border:1px solid var(--ev-muted);border-radius:.4rem;background:var(--cat-bg);color:var(--cat-fg);font-weight:600;}'
    + '.eg-ev .eg-ev-lane span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}'
    + '.eg-ev .eg-ev-lane.is-cancelled span{text-decoration:line-through;}'
    // Time instead of the date on the leaf
    + '.eg-ev .eg-ev-leaf-month svg{display:block;margin:0 auto;font-size:.95rem;}'
    + '.eg-ev .eg-ev-leaf-time{padding:.4rem 0 .15rem;font-size:1.2rem;font-weight:800;font-variant-numeric:tabular-nums;}'
    + '.eg-ev .eg-ev-hint{display:grid;justify-items:start;gap:1rem;padding:1.5rem;border:1.5px dashed var(--ev-border);border-radius:.9rem;}'

    // Loading, error, subscribe
    + '.eg-ev .eg-ev-skeleton{height:6.2rem;margin-bottom:.7rem;border-radius:.9rem;background:var(--ev-primary-light);animation:eg-ev-pulse 1.4s ease-in-out infinite;}'
    + '@keyframes eg-ev-pulse{50%{opacity:.45;}}'
    + '.eg-ev .eg-ev-subscribe{display:flex;gap:.6rem;margin-top:1.8rem;font-size:.95rem;color:var(--ev-muted);}'

    // Wide container: entries with text in the grid, day panel next to it
    + '@container eg-ev (min-width:40rem){'
    + '.eg-ev .eg-ev-day{align-items:stretch;height:6.8rem;padding:.3rem;}'
    + '.eg-ev .eg-ev-num{align-self:flex-start;}'
    + '.eg-ev .eg-ev-entries{flex-direction:column;align-items:stretch;gap:2px;}'
    + '.eg-ev .eg-ev-entry{width:100%;height:auto;padding:.2em .35em;border:0;border-radius:.35rem;font-size:.75rem;font-weight:600;line-height:1.2;text-align:left;}'
    + '.eg-ev .eg-ev-entry>span{position:static;width:auto;min-width:0;height:auto;clip-path:none;overflow-wrap:break-word;hyphens:auto;'
    + 'display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;}'
    + '.eg-ev .is-stack .eg-ev-entry{width:100%;height:auto;padding:.1em .35em;}'
    + '.eg-ev .is-stack .eg-ev-entry>span{display:block;white-space:nowrap;text-overflow:ellipsis;}'
    // Two events: time and title on separate lines
    + '.eg-ev .is-pair .eg-ev-entry b{display:block;}'
    + '.eg-ev .is-stack .eg-ev-entry.is-extra{width:1px;height:1px;padding:0;}'
    + '.eg-ev .eg-ev-rest{padding:.15em .35em;font-size:.75rem;text-align:left;}'
    + '.eg-ev .eg-ev-rest span{display:inline;}'
    + '}'
    + '@container eg-ev (min-width:60rem){'
    + '.eg-ev .eg-ev-cal{grid-template-columns:minmax(0,1.9fr) minmax(0,1fr);}'
    + '}'
    // Narrow list (phone or day panel): pills move below the title
    + '@container eg-ev-list (max-width:34rem){'
    + '.eg-ev .eg-ev-item{grid-template-columns:auto 1fr;gap:0 .9rem;padding-right:2.4rem;}'
    + '.eg-ev .eg-ev-side{grid-column:2;}'
    + '.eg-ev .eg-ev-pills{justify-content:flex-start;margin-top:.4rem;}'
    + '.eg-ev .eg-ev-pills:empty{display:none;}'
    + '.eg-ev .eg-ev-chevron{position:absolute;top:.95rem;right:.8rem;}'
    + '.eg-ev .eg-ev-details{margin-right:-1.4rem;}'
    + '}'
    + '@media (prefers-reduced-motion:reduce){.eg-ev *,.eg-ev *::after{animation:none !important;transition:none !important;}}'
    // Windows high contrast drops backgrounds - keep the selected state visible
    + '@media (forced-colors:active){.eg-ev [aria-pressed="true"]{outline:3px solid Highlight;outline-offset:-3px;}.eg-ev .eg-ev-entry,.eg-ev .eg-ev-dots i{border:1px solid CanvasText;}}';

  // ── Helpers ──

  function escHtml(str) {
    return String(str || '').replace(/&/g, '&amp;')
                            .replace(/</g, '&lt;')
                            .replace(/>/g, '&gt;')
                            .replace(/"/g, '&quot;')
                            .replace(/'/g, '&#39;');
  }

  function svg(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"'
      + ' stroke-linejoin="round" aria-hidden="true" focusable="false">' + ICONS[name] + '</svg>';
  }

  function sr(text) {
    return '<span class="eg-ev-sr">' + escHtml(text) + '</span>';
  }

  function extLink(link, srPrefix) {
    return '<a href="' + escHtml(link.url) + '" target="_blank" rel="noopener noreferrer">'
      + (srPrefix ? sr(srPrefix) : '') + escHtml(link.label) + sr(' (öffnet in neuem Tab)') + '</a>';
  }

  function plural(count) {
    return count + (count === 1 ? ' Termin' : ' Termine');
  }

  // ── Date and time ──
  // All times are Berlin wall clock times, stored as if they were UTC. Visitors in other
  // time zones therefore see the time on site, and day arithmetic has no DST jumps.

  function formatter(options) {
    options.timeZone = 'UTC';
    var format = new Intl.DateTimeFormat('de-DE', options);
    return function (ms) { return format.format(ms); };
  }

  var fmtTime      = formatter({ hour: '2-digit', minute: '2-digit' });
  var fmtMonth     = formatter({ month: 'long', year: 'numeric' });
  var fmtDay       = formatter({ weekday: 'long', day: 'numeric', month: 'long' });
  var fmtFull      = formatter({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  var fmtShort     = formatter({ day: 'numeric', month: 'numeric' });
  var fmtMedium    = formatter({ weekday: 'short', day: 'numeric', month: 'long' });
  var fmtMonthName = formatter({ month: 'long' });
  var fmtWeekday   = formatter({ weekday: 'short' });

  function shortMonth(ms) {
    return fmtMonthName(ms).slice(0, 3);
  }

  function parseWall(value) {
    var m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/.exec(value || '');
    return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : null;
  }

  function nowWall() {
    var parts = {};
    new Intl.DateTimeFormat('en-GB', {
      timeZone: TIME_ZONE, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
    }).formatToParts(new Date()).forEach(function (part) { parts[part.type] = part.value; });
    return Date.UTC(+parts.year, parts.month - 1, +parts.day, +parts.hour, +parts.minute);
  }

  function dayStart(ms) {
    return Math.floor(ms / DAY_MS) * DAY_MS;
  }

  function monthStart(ms, offset) {
    var date = new Date(ms);
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + (offset || 0), 1);
  }

  function isoDay(ms) {
    return new Date(ms).toISOString().slice(0, 10);
  }

  function relativeLabel(event, now) {
    if (!event.allDay && event.start <= now && now < event.end) { return 'Läuft gerade'; }
    var days = Math.round((dayStart(event.start) - dayStart(now)) / DAY_MS);
    if (days <= 0)  { return 'Heute'; }
    if (days === 1) { return 'Morgen'; }
    if (days < 14)  { return 'in ' + days + ' Tagen'; }
    if (days < 60)  { return 'in ' + Math.floor(days / 7) + ' Wochen'; }
    return 'in ' + Math.floor(days / 30) + ' Monaten';
  }

  // ── API data ──

  function splitHashtags(text) {
    var tags = [];
    // No match for HTML entities (&#39;) or URL fragments (href="...#section")
    var rest = text.replace(/(^|[^&\p{L}\p{N}_/"=])(#[\p{L}\p{N}_]+)/gu, function (match, before, tag) {
      tags.push(tag);
      return before;
    });
    return { text: rest.replace(/[ \t]+/g, ' ').trim(), tags: tags };
  }

  // Allow-list: everything else is reduced to its text, attributes are dropped except safe link targets.
  function sanitizeHtml(html) {
    var allowed = ['A', 'BR', 'P', 'B', 'STRONG', 'I', 'EM', 'UL', 'OL', 'LI'];
    var dropped = ['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'TEMPLATE', 'NOSCRIPT', 'SVG', 'MATH'];

    function walk(node) {
      var out = '';
      node.childNodes.forEach(function (child) {
        if (child.nodeType === Node.TEXT_NODE) {
          out += escHtml(child.nodeValue);
          return;
        }
        var tag = child.nodeName.toUpperCase();
        if (child.nodeType !== Node.ELEMENT_NODE || dropped.indexOf(tag) !== -1) { return; }
        if (tag === 'BR') {
          out += '<br>';
        } else if (tag === 'A' && /^(https?:|mailto:)/i.test((child.getAttribute('href') || '').trim())) {
          out += '<a href="' + escHtml(child.getAttribute('href').trim()) + '" target="_blank" rel="noopener noreferrer">'
            + walk(child) + sr(' (öffnet in neuem Tab)') + '</a>';
        } else if (tag !== 'A' && allowed.indexOf(tag) !== -1) {
          out += '<' + tag.toLowerCase() + '>' + walk(child) + '</' + tag.toLowerCase() + '>';
        } else {
          out += walk(child);
        }
      });
      return out;
    }

    // Plain text: keep line breaks
    var source = /<[a-z]/i.test(html) ? html : html.replace(/\r?\n/g, '<br>');
    return walk(new DOMParser().parseFromString(source, 'text/html').body);
  }

  function lowerKeys(group) {
    var result = {};
    Object.keys(group || {}).forEach(function (key) { result[key.toLowerCase()] = group[key]; });
    return result;
  }

  // The events are still shown when tags.json is not available, just without categories
  function loadTags() {
    return fetch(TAGS_URL).then(function (response) {
      if (!response.ok) { throw new Error('HTTP ' + response.status); }
      return response.json();
    }).catch(function () {
      return {};
    }).then(function (data) {
      return { categories: lowerKeys(data.description_tags), places: lowerKeys(data.location_tags) };
    });
  }

  function tagExtras(key) {
    return Object.hasOwn(TAG_EXTRAS, key) ? TAG_EXTRAS[key] : {};
  }

  function tagIcon(key) {
    return tagExtras(key).icon || 'calendar';
  }

  function tagClass(key) {
    return 'eg-ev-c-' + (tagExtras(key).icon ? key : 'other');
  }

  function findKey(keys, group) {
    return keys.filter(function (key) { return Object.hasOwn(group, key); })[0];
  }

  function normalizeEvent(raw, tags) {
    var extra      = raw.additionalProperties || {};
    var startArray = extra.dtstart_array || [];
    var endArray   = extra.dtend_array || [];
    var start      = parseWall(raw.dtstart_tz || raw.dtstart);
    if (start === null) { return null; }

    var allDay = /^\d{8}$/.test(raw.dtstart || '');
    if (allDay) { start = parseWall(raw.dtstart); }

    var end = parseWall(allDay ? raw.dtend : raw.dtend_tz || raw.dtend);
    if (end === null || end < start) { end = allDay ? start + DAY_MS : start; }

    var parsed = splitHashtags(raw.description || '');
    var keys   = parsed.tags.map(function (tag) { return tag.slice(1).toLowerCase(); });
    var cat    = findKey(keys, tags.categories);
    var place  = findKey(keys, tags.places);

    return {
      title:     raw.summary || 'Termin',
      location:  raw.location || (place ? tags.places[place].location : '') || '',
      html:      parsed.text ? sanitizeHtml(parsed.text) : '',
      tags:      parsed.tags,
      cat:       cat || OTHER,
      category:  cat ? tags.categories[cat] : {},
      elsewhere: place ? place !== HOME_TAG : keys.indexOf(EXTERN_TAG) !== -1,
      place:     place ? { label: tags.places[place].location || tags.places[place].label, url: tagExtras(place).url } : null,
      start:     start,
      end:       end,
      // An event that ends at midnight does not touch the next day
      firstDay:  dayStart(start),
      lastDay:   dayStart(Math.max(start, end - 1)),
      allDay:    allDay,
      cancelled: raw.status === 'CANCELLED',
      uid:       raw.uid || 'termin',
      startUnix: startArray[2],
      endUnix:   endArray[2]
    };
  }

  // ── ICS export of a single event ──

  function buildIcs(event) {
    function text(value) {
      return value.replace(/\\/g, '\\\\').replace(/([;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
    }

    function stamp(ms) {
      return new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');
    }

    function dateLine(name, wall, unix) {
      if (event.allDay) { return name + ';VALUE=DATE:' + stamp(wall).slice(0, 8); }
      // Without a timestamp from the API: floating local time
      return name + ':' + (unix ? stamp(unix * 1000) : stamp(wall).slice(0, 15));
    }

    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Erfindergeist Juelich e.V.//eg-events//DE',
      'BEGIN:VEVENT',
      // Recurring events share one uid, the day makes it unique
      'UID:' + isoDay(event.start) + '-' + text(event.uid),
      'DTSTAMP:' + stamp(Date.now()),
      dateLine('DTSTART', event.start, event.startUnix),
      dateLine('DTEND', event.end, event.endUnix),
      'SUMMARY:' + text(event.title),
      'LOCATION:' + text(event.location),
      'END:VEVENT',
      'END:VCALENDAR'
    ];

    return lines.map(function (line) {
      // Fold long lines (max. 75 octets, umlauts count twice)
      return line.replace(/(.{36})(?=.)/gu, '$1\r\n ');
    }).join('\r\n') + '\r\n';
  }

  function downloadIcs(event) {
    var url  = URL.createObjectURL(new Blob([buildIcs(event)], { type: 'text/calendar;charset=utf-8' }));
    var link = document.createElement('a');
    link.href     = url;
    link.download = 'erfindergeist-' + isoDay(event.start) + '.ics';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  // ── Event row (list view and day panel) ──

  function timeHtml(event, hidden) {
    var multiDay = event.lastDay > event.firstDay;
    var last     = event.allDay || event.end % DAY_MS === 0 ? event.lastDay : event.end;
    var iso      = event.allDay ? isoDay(event.start) : new Date(event.start).toISOString().slice(0, 16);
    var visible;

    if (event.allDay) {
      visible = multiDay ? fmtMedium(event.firstDay) + ' - ' + fmtMedium(last) + ', ganztägig' : 'Ganztägig';
    } else if (multiDay) {
      visible = fmtMedium(event.start) + ', ' + fmtTime(event.start) + ' - ' + fmtMedium(last) + ', ' + fmtTime(event.end) + ' Uhr';
    } else {
      visible = fmtTime(event.start) + (event.end > event.start ? ' - ' + fmtTime(event.end) : '') + ' Uhr';
    }

    return '<span' + (hidden ? ' class="eg-ev-sr"' : '') + '>' + svg('clock') + '<time datetime="' + iso + '">'
      + (multiDay ? '' : sr(fmtFull(event.start) + ', '))
      + '<strong>' + visible + '</strong></time></span>';
  }

  function pillsHtml(event, now, isNext) {
    var days = (event.firstDay - dayStart(now)) / DAY_MS;
    var html = '';
    if (event.cancelled) { html += '<span class="eg-ev-pill eg-ev-pill-strong">Abgesagt</span>'; }
    if (event.elsewhere) { html += '<span class="eg-ev-pill eg-ev-pill-place">Anderer Ort</span>'; }
    if (isNext) {
      html += '<span class="eg-ev-pill eg-ev-pill-strong">' + sr('Nächster Termin: ') + relativeLabel(event, now) + '</span>';
    } else if (days < 14) {
      html += '<span class="eg-ev-pill">' + relativeLabel(event, now) + '</span>';
    }
    return html;
  }

  function detailsHtml(event) {
    var text = event.category.description;
    var url  = tagExtras(event.cat).url;
    var html = '';

    if (event.elsewhere) {
      html += '<p class="eg-ev-note">' + svg('alert') + '<span>Achtung! Dieser Termin findet nicht in unserer Werkstatt statt'
        + (event.place ? ', sondern hier: ' + (event.place.url ? extLink(event.place) : escHtml(event.place.label)) : '. Bitte achte auf die Adresse.')
        + '</span></p>';
    }
    if (event.html || text || url) {
      html += '<div class="eg-ev-desc">' + (event.html ? '<div>' + event.html + '</div>' : '');
      if (text) { html += '<p>' + escHtml(text) + '</p>'; }
      if (url)  { html += '<p>Mehr Infos: ' + extLink({ url: url, label: event.category.label }) + '</p>'; }
      html += '</div>';
    }
    if (event.location) {
      html += '<div><p>' + sr('Adresse: ') + escHtml(event.location) + '</p>'
        + '<div class="eg-ev-maps"><span aria-hidden="true">Karte:</span>'
        + MAPS.map(function (map) {
          return extLink({ url: map.url + encodeURIComponent(event.location), label: map.label }, 'Karte: ');
        }).join('') + '</div></div>';
    }

    html += '<div class="eg-ev-foot">'
      + '<button type="button" class="eg-ev-btn" data-act="ics">' + svg('save') + '<span>In Kalender speichern'
      + sr(': ' + event.title + ', ' + fmtDay(event.start)) + '</span></button>';
    if (event.tags.length) {
      html += '<ul class="eg-ev-tags" aria-label="Schlagwörter">'
        + event.tags.map(function (tag) { return '<li>' + escHtml(tag) + '</li>'; }).join('') + '</ul>';
    }
    return html + '</div>';
  }

  // Schedule of one day: shows at a glance what runs when and what overlaps.
  // Decorative, the same times are in the list below.
  function planHtml(events, day) {
    var hour  = DAY_MS / 24;
    var timed = events.filter(function (event) { return !event.allDay; });
    if (!timed.length) { return ''; }

    function begin(event) { return Math.max(event.start, day); }
    function finish(event) { return Math.min(Math.max(event.end, event.start), day + DAY_MS); }

    var first = Math.floor((Math.min.apply(null, timed.map(begin)) - day) / hour);
    var last  = Math.ceil((Math.max.apply(null, timed.map(finish)) - day) / hour);
    first = Math.min(first, 21);
    last  = Math.max(last, first + 3);

    var step = Math.ceil((last - first) / 6);
    var html = '<div class="eg-ev-plan" aria-hidden="true">';

    function percent(ms) {
      return ((ms - day) / hour - first) / (last - first) * 100;
    }

    for (var tick = first; tick < last; tick += step) {
      html += '<span class="eg-ev-tick" style="left:' + percent(day + tick * hour) + '%">' + tick + '</span>';
    }
    events.forEach(function (event) {
      var left  = event.allDay ? 0 : percent(begin(event));
      var width = event.allDay ? 100 : percent(finish(event)) - left;
      html += '<div class="eg-ev-lane ' + tagClass(event.cat) + (event.cancelled ? ' is-cancelled' : '') + '"'
        + ' style="margin-left:min(' + left + '%,100% - 1.7rem);width:' + width + '%">'
        + svg(tagIcon(event.cat)) + '<span>' + escHtml(event.title) + '</span></div>';
    });
    return html + '</div>';
  }

  function isSingleTimed(event) {
    return !event.allDay && event.lastDay === event.firstDay;
  }

  // Calendar leaf next to the title. Decorative, screen readers get the full date with the time.
  function leafHtml(event, showTime) {
    var multiDay = event.lastDay > event.firstDay;

    if (showTime && isSingleTimed(event)) {
      return '<div class="eg-ev-leaf" aria-hidden="true">'
        + '<span class="eg-ev-leaf-month">' + svg(tagIcon(event.cat)) + '</span>'
        + '<span class="eg-ev-leaf-time">' + fmtTime(event.start) + '</span>'
        + '<span class="eg-ev-leaf-week">' + (event.end > event.start ? 'bis ' + fmtTime(event.end) : 'Uhr') + '</span>'
        + '</div>';
    }
    return '<div class="eg-ev-leaf" aria-hidden="true">'
      + '<span class="eg-ev-leaf-month">' + shortMonth(event.start) + '</span>'
      + '<span class="eg-ev-leaf-day">' + new Date(event.start).getUTCDate() + '</span>'
      + '<span class="eg-ev-leaf-week">' + (multiDay ? 'bis ' + fmtShort(event.lastDay) : fmtWeekday(event.start)) + '</span>'
      + '</div>';
  }

  // opts: id, level (heading), open, isNext, showTime (leaf), now
  function itemHtml(event, opts) {
    var cls      = 'eg-ev-item ' + tagClass(event.cat)
      + (opts.isNext ? ' is-next' : '') + (opts.open ? ' is-open' : '') + (event.cancelled ? ' is-cancelled' : '');
    var heading  = 'h' + opts.level;

    return '<li class="' + cls + '" data-event="' + event.index + '">'
      + leafHtml(event, opts.showTime)
      + '<div class="eg-ev-main">'
      +   '<' + heading + ' class="eg-ev-title"><button type="button" data-act="toggle" data-key="toggle-' + event.index + '"'
      +     ' aria-expanded="' + opts.open + '" aria-controls="' + opts.id + '">' + escHtml(event.title) + '</button></' + heading + '>'
      +   '<p class="eg-ev-meta">' + timeHtml(event, opts.showTime && isSingleTimed(event)) // visible on the leaf
      +     (event.location ? '<span>' + svg('pin') + '<span>' + sr('Ort: ') + escHtml(event.location.split(',')[0]) + '</span></span>' : '')
      +   '</p>'
      + '</div>'
      + '<div class="eg-ev-side">'
      +   '<div class="eg-ev-pills">' + pillsHtml(event, opts.now, opts.isNext) + '</div>'
      +   '<span class="eg-ev-chevron">' + svg('down') + '</span>'
      + '</div>'
      + '<div class="eg-ev-details" id="' + opts.id + '"' + (opts.open ? '' : ' hidden') + '>' + detailsHtml(event) + '</div>'
      + '</li>';
  }

  // ── Component ──

  var instances = 0;

  class EgEvents extends HTMLElement {
    connectedCallback() {
      if (this._body) { return; } // moved in the DOM, already set up

      // Script loaded before the element: the content (server-rendered list) is not parsed yet
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', this.connectedCallback.bind(this), { once: true });
        return;
      }

      if (!document.getElementById('eg-events-styles')) {
        var style = document.createElement('style');
        style.id = 'eg-events-styles';
        style.textContent = CSS_EVENTS;
        document.head.prepend(style);
      }

      this._id     = 'eg-ev-' + (++instances);
      this._view   = this.getAttribute('view') === 'calendar' ? 'calendar' : 'list';
      this._filter = '';
      this._limit  = PAGE_SIZE;
      this._open   = {}; // expanded rows of the list view

      // Server-rendered events inside the element are for search engines and visitors without
      // JavaScript. They stay visible until the component has its data, also if loading fails.
      this._fallback = this.children.length > 0;
      if (!this._fallback) { this.textContent = ''; }

      this.insertAdjacentHTML('beforeend', '<section class="eg-ev" aria-label="Termine"' + (this._fallback ? ' hidden' : '') + '>'
        + '<div class="eg-ev-bar"></div>'
        + '<p class="eg-ev-sr" role="status"></p>'
        + '<div class="eg-ev-body" tabindex="-1"></div>'
        + '<p class="eg-ev-subscribe">' + svg('rss') + '<span>Keinen Termin verpassen: '
        +   '<a href="' + ICS_URL.replace(/^https:/, 'webcal:') + '">Kalender abonnieren</a> oder '
        +   '<a href="' + ICS_URL + '">ICS-Datei öffnen</a></span></p>'
        + '</section>');
      this._root   = this.lastElementChild;
      this._bar    = this._root.querySelector('.eg-ev-bar');
      this._status = this._root.querySelector('[role="status"]');
      this._body   = this._root.querySelector('.eg-ev-body');

      this.addEventListener('click', this._onClick.bind(this));
      this._load();
    }

    _load() {
      this._bar.innerHTML  = '';
      this._body.innerHTML = '<div class="eg-ev-skeleton"></div><div class="eg-ev-skeleton"></div><div class="eg-ev-skeleton"></div>';
      this._say('Termine werden geladen.');

      var events = fetch(this.getAttribute('src') || EVENTS_URL).then(function (response) {
        if (!response.ok) { throw new Error('HTTP ' + response.status); }
        return response.json();
      });

      Promise.all([events, loadTags()]).then(function (results) {
        this._categories = results[1].categories;
        this._events = results[0].map(function (raw) { return normalizeEvent(raw, results[1]); })
          .filter(Boolean)
          .sort(function (a, b) { return a.start - b.start; });
        this._events.forEach(function (event, index) { event.index = index; });
        this._now = nowWall();
        this._selectMonth(this._firstEventMonth());
        this._render();
        this._replaceFallback();
        this._say(plural(this._events.length) + ' geladen.');
      }.bind(this)).catch(function () {
        if (this._fallback) { return; } // the server-rendered list is still there
        this._bar.innerHTML  = '';
        this._body.innerHTML = '<div class="eg-ev-hint"><p>Die Termine konnten leider nicht geladen werden.</p>'
          + '<button type="button" class="eg-ev-btn" data-act="retry">Erneut versuchen</button></div>';
        this._say('Die Termine konnten leider nicht geladen werden.');
      }.bind(this));
    }

    _replaceFallback() {
      if (!this._fallback) { return; }
      var hadFocus = this.contains(document.activeElement);
      this._fallback = false;
      this.replaceChildren(this._root);
      this._root.hidden = false;
      if (hadFocus) { this._body.focus({ preventScroll: true }); }
    }

    _say(text) {
      this._status.textContent = text;
    }

    _categoryLabel(cat) {
      return cat === OTHER ? 'Weitere' : this._categories[cat].label || cat;
    }

    _visible() {
      var filter = this._filter;
      return this._events.filter(function (event) { return !filter || event.cat === filter; });
    }

    _eventsBetween(first, last) {
      return this._visible().filter(function (event) { return event.firstDay <= last && event.lastDay >= first; });
    }

    // Running events may have started in an earlier month - the calendar starts with the current one
    _firstEventMonth() {
      var next = this._visible()[0];
      return monthStart(Math.max(this._now, next ? next.start : 0));
    }

    _selectMonth(month) {
      var event   = this._eventsBetween(Math.max(month, dayStart(this._now)), monthStart(month, 1) - DAY_MS)[0];
      this._month = month;
      this._day   = event ? Math.max(event.firstDay, month, dayStart(this._now)) : null;
    }

    // Redraws everything and puts the focus back on the same control
    _render() {
      var active = this.contains(document.activeElement) ? document.activeElement.dataset.key : null;
      var ribbon = this._body.querySelector('.eg-ev-ribbon');
      var scroll = ribbon ? ribbon.scrollLeft : 0;

      if (!this._events.length) {
        this._bar.innerHTML  = '';
        this._body.innerHTML = '<div class="eg-ev-hint"><p>Aktuell sind keine Termine geplant. Schau bald wieder vorbei!</p></div>';
        return;
      }

      this._bar.innerHTML  = this._barHtml();
      this._body.innerHTML = this._view === 'calendar' ? this._calendarHtml() : this._listHtml();

      ribbon = this._body.querySelector('.eg-ev-ribbon');
      if (ribbon) {
        var current = ribbon.querySelector('[aria-pressed="true"]');
        ribbon.scrollLeft = scroll;
        if (current.offsetLeft < scroll || current.offsetLeft + current.offsetWidth > scroll + ribbon.clientWidth) {
          ribbon.scrollLeft = current.offsetLeft - (ribbon.clientWidth - current.offsetWidth) / 2;
        }
      }
      if (active) { this._focus(active); }
    }

    _focus(key) {
      var target = this.querySelector('[data-key="' + key + '"]') || this._body;
      target.focus({ preventScroll: true });
    }

    _barHtml() {
      var counts = {};
      this._events.forEach(function (event) { counts[event.cat] = (counts[event.cat] || 0) + 1; });
      var cats = Object.keys(this._categories).concat(OTHER).filter(function (cat) { return counts[cat]; });
      var html = '';

      if (cats.length > 1) {
        html += '<div class="eg-ev-filter" role="group" aria-label="Termine filtern">'
          + '<button type="button" class="eg-ev-chip eg-ev-chip-all" data-act="filter" data-value="" data-key="filter-"'
          + ' aria-pressed="' + !this._filter + '">Alle <span class="eg-ev-count">' + this._events.length + sr(' Termine') + '</span></button>';
        cats.forEach(function (cat) {
          html += '<button type="button" class="eg-ev-chip ' + tagClass(cat) + '" data-act="filter" data-value="' + cat + '"'
            + ' data-key="filter-' + cat + '" aria-pressed="' + (this._filter === cat) + '">'
            + '<span class="eg-ev-bubble">' + svg(tagIcon(cat)) + '</span>' + escHtml(this._categoryLabel(cat))
            + ' <span class="eg-ev-count">' + counts[cat] + sr(counts[cat] === 1 ? ' Termin' : ' Termine') + '</span></button>';
        }, this);
        html += '</div>';
      }

      return html + '<div class="eg-ev-switch" role="group" aria-label="Ansicht">'
        + [['list', 'Liste', 'list'], ['calendar', 'Kalender', 'calendar']].map(function (view) {
          return '<button type="button" data-act="view" data-value="' + view[0] + '" data-key="view-' + view[0] + '"'
            + ' aria-pressed="' + (this._view === view[0]) + '">' + svg(view[2]) + view[1] + '</button>';
        }, this).join('') + '</div>';
    }

    _listHtml() {
      var events = this._visible();
      var months = [];
      events.forEach(function (event) {
        var start = monthStart(event.start);
        if (!months.length || months[months.length - 1].start !== start) { months.push({ start: start, events: [] }); }
        months[months.length - 1].events.push(event);
      });

      var shown = 0;
      var html  = '';
      months.forEach(function (month) {
        if (shown >= this._limit) { return; }
        html += '<section><h2 class="eg-ev-month">' + fmtMonth(month.start)
          + ' <small>' + plural(month.events.length) + '</small></h2><ul class="eg-ev-list" role="list">';
        month.events.forEach(function (event) {
          html += itemHtml(event, {
            id:     this._id + '-details-' + event.index,
            level:  3,
            open:   !!this._open[event.index],
            isNext: event === events[0],
            now:    this._now
          });
        }, this);
        html += '</ul></section>';
        shown += month.events.length;
      }, this);

      this._shown = shown;
      if (shown < events.length) {
        html += '<button type="button" class="eg-ev-btn eg-ev-more" data-act="more">Weitere Termine anzeigen (' + (events.length - shown) + ')</button>';
      }
      return html;
    }

    _months() {
      var last   = Math.max.apply(null, this._events.map(function (event) { return event.lastDay; }));
      var months = [];
      for (var month = monthStart(this._now); month <= Math.max(last, this._now); month = monthStart(month, 1)) {
        months.push(month);
      }
      return months;
    }

    _calendarHtml() {
      var months = this._months();
      var index  = months.indexOf(this._month);

      function navButton(act, icon, label, target) {
        return '<button type="button" data-act="month" data-key="' + act + '"'
          + (target ? ' data-value="' + target + '"' : ' aria-disabled="true"')
          + ' aria-label="' + label + (target ? ': ' + fmtMonth(target) : '') + '">' + svg(icon) + '</button>';
      }

      return this._ribbonHtml(months)
        + '<div class="eg-ev-cal"><div>'
        + '<div class="eg-ev-nav"><h2 id="' + this._id + '-month">' + fmtMonth(this._month) + '</h2>'
        + navButton('prev', 'prev', 'Vorheriger Monat', months[index - 1])
        + navButton('next', 'next', 'Nächster Monat', months[index + 1])
        + '</div>' + this._gridHtml() + '</div>' + this._panelHtml() + '</div>';
    }

    // Overview of all months with events, also a shortcut to jump there
    _ribbonHtml(months) {
      return '<div class="eg-ev-ribbon" role="group" aria-label="Monat wählen">'
        + months.map(function (month) {
          var count = this._eventsBetween(month, monthStart(month, 1) - DAY_MS).length;
          return '<button type="button" data-act="month" data-value="' + month + '" data-key="month-' + month + '"'
            + ' aria-pressed="' + (month === this._month) + '">'
            + '<b>' + shortMonth(month) + sr(fmtMonthName(month).slice(3)) + '</b> '
            + '<small>' + new Date(month).getUTCFullYear() + '</small>' + sr(', ' + plural(count))
            + '<span class="eg-ev-dots" aria-hidden="true">' + '<i></i>'.repeat(Math.min(count, 5)) + '</span></button>';
        }, this).join('') + '</div>';
    }

    _gridHtml() {
      var days  = (monthStart(this._month, 1) - this._month) / DAY_MS;
      var lead  = (new Date(this._month).getUTCDay() + 6) % 7; // week starts on Monday
      var cells = Math.ceil((lead + days) / 7) * 7;
      var html  = '<table class="eg-ev-grid" aria-labelledby="' + this._id + '-month"><thead><tr>'
        + ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'].map(function (name) {
          return '<th scope="col"><span aria-hidden="true">' + name.slice(0, 2) + '</span>' + sr(name) + '</th>';
        }).join('') + '</tr></thead><tbody>';

      for (var i = 0; i < cells; i++) {
        if (i % 7 === 0) { html += '<tr>'; }
        html += i < lead || i >= lead + days ? '<td></td>' : this._dayHtml(this._month + (i - lead) * DAY_MS);
        if (i % 7 === 6) { html += '</tr>'; }
      }
      return html + '</tbody></table>';
    }

    _dayHtml(day) {
      var today  = dayStart(this._now);
      var events = this._eventsBetween(day, day);
      var number = '<span class="eg-ev-num">' + new Date(day).getUTCDate() + '</span>';
      var cls    = (day === today ? 'is-today' : '') + (day < today ? 'is-past' : '');
      var shown  = events.length > 3 ? 2 : events.length; // three lines fit: events or "+n weitere"
      var note   = day === today ? sr(' (heute)') : '';

      if (!events.length) {
        return '<td class="' + cls + '"><span class="eg-ev-day">' + number + note + '</span></td>';
      }

      return '<td class="' + cls + '"><button type="button" class="eg-ev-day' + (events.length > 1 ? ' is-stack' : '')
        + (events.length === 2 ? ' is-pair' : '') + '" data-act="day" data-value="' + day + '"'
        + ' data-key="day-' + day + '" aria-pressed="' + (day === this._day) + '">'
        + number + sr('. ' + fmtMonthName(day) + ', ' + plural(events.length) + ': ') + note
        + '<span class="eg-ev-entries">'
        + events.map(function (event, index) {
          var time = event.allDay || event.firstDay < day ? '' : '<b>' + fmtTime(event.start) + '</b> ';
          return '<span class="eg-ev-entry ' + tagClass(event.cat) + (event.cancelled ? ' is-cancelled' : '') + (index >= shown ? ' is-extra' : '') + '">'
            + '<span>' + time + escHtml(event.title) + sr(event.cancelled ? ' (abgesagt). ' : '. ') + '</span></span>';
        }).join('')
        + (events.length > shown ? '<span class="eg-ev-rest" aria-hidden="true">+' + (events.length - shown) + '<span> weitere</span></span>' : '')
        + '</span></button></td>';
    }

    _panelHtml() {
      var next = this._visible().filter(function (event) { return event.firstDay > this._month; }, this)[0]
        || this._visible()[0];
      var html = '<div class="eg-ev-panel">';

      if (this._day === null) {
        return html + '<div class="eg-ev-hint"><p>In diesem Monat sind keine Termine geplant.</p>'
          + '<button type="button" class="eg-ev-btn" data-act="month" data-value="' + monthStart(Math.max(next.start, this._now)) + '">'
          + 'Zum Termin am ' + fmtShort(next.start) + ' springen</button></div></div>';
      }

      var events  = this._eventsBetween(this._day, this._day);
      var several = events.length > 1;
      html += '<h3>' + fmtDay(this._day) + (several ? ' <small>' + plural(events.length) + '</small>' : '') + '</h3>'
        + (several ? planHtml(events, this._day) : '') + '<ul class="eg-ev-list" role="list">';
      events.forEach(function (event) {
        html += itemHtml(event, {
          id:       this._id + '-details-' + event.index,
          level:    4,
          open:     !several, // several events: overview first
          isNext:   false,
          showTime: several,
          now:      this._now
        });
      }, this);
      return html + '</ul></div>';
    }

    _onClick(clickEvent) {
      var button = clickEvent.target.closest('[data-act]');
      if (!button || button.getAttribute('aria-disabled') === 'true') { return; }
      var value = button.dataset.value;

      switch (button.dataset.act) {
        case 'retry':
          this._body.focus({ preventScroll: true });
          this._load();
          break;
        case 'view':
          this._view = value;
          this._render();
          this._say(value === 'calendar' ? 'Kalenderansicht, ' + this._monthSummary() : 'Listenansicht, ' + plural(this._visible().length));
          break;
        case 'filter':
          this._filter = value;
          this._limit  = PAGE_SIZE;
          this._selectMonth(this._view === 'calendar' ? this._month : this._firstEventMonth());
          this._render();
          this._say(plural(this._visible().length) + (value ? ' in der Kategorie ' + this._categoryLabel(value) : ''));
          break;
        case 'more':
          var firstNew = this._visible()[this._shown];
          this._limit  = this._shown + PAGE_SIZE;
          this._render();
          this._focus('toggle-' + firstNew.index);
          this._say(this._shown + ' von ' + plural(this._visible().length) + ' angezeigt');
          break;
        case 'month':
          this._selectMonth(+value);
          this._render();
          if (!button.dataset.key) { this._focus('day-' + this._day); } // jump button is gone after the redraw
          this._say(this._monthSummary());
          break;
        case 'day':
          this._day = +value;
          this._render();
          this._say(fmtDay(this._day) + ' ausgewählt, Details folgen nach dem Kalender');
          break;
        case 'toggle':
          this._toggle(button);
          break;
        case 'ics':
          downloadIcs(this._events[button.closest('[data-event]').dataset.event]);
          break;
      }
    }

    _monthSummary() {
      return fmtMonth(this._month) + ', ' + plural(this._eventsBetween(this._month, monthStart(this._month, 1) - DAY_MS).length);
    }

    _toggle(button) {
      var item = button.closest('[data-event]');
      var open = button.getAttribute('aria-expanded') !== 'true';
      button.setAttribute('aria-expanded', open);
      item.classList.toggle('is-open', open);
      item.querySelector('.eg-ev-details').hidden = !open;
      if (this._view === 'list') { this._open[item.dataset.event] = open; }
    }
  }

  customElements.define('eg-events', EgEvents);
}());
