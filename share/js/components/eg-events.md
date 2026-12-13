# eg-events - WordPress Integration

The `<eg-events>` component shows the upcoming club events from the WordPress calendar plugin, as a list or as a month calendar (switch at the top right). Visitors can filter by category, save a single event as an ICS file and subscribe to the whole calendar. It needs the calendar plugin on erfindergeist.org, but no further configuration.

## Option A: Custom HTML block (no server access needed)

The **Custom HTML** block has separate tabs for HTML and JavaScript.

Tab **HTML**:

```html
<eg-events>[egj_calendar max_events="50"]</eg-events>
```

Tab **JavaScript** - only JavaScript, no `<script>` tag. WordPress adds its own one, a second tag inside it ends in `Unexpected token '<'`:

```js
var egEvents = document.createElement('script');
egEvents.src = 'https://share.erfindergeist.org/js/components/eg-events.js';
document.head.appendChild(egEvents);
```

Save the page - done.

## Option B: functions.php + Custom HTML block (recommended)

The script is loaded cleanly via the WordPress queue and is not duplicated when the component appears multiple times.

**Step 1:** Add to `functions.php` in your active theme:

```php
add_action('wp_enqueue_scripts', function () {
  wp_enqueue_script(
    'eg-events',
    'https://share.erfindergeist.org/js/components/eg-events.js',
    [],   // no dependencies
    null, // no version string
    true  // load in <body>, not <head>
  );
});
```

**Step 2:** Add a **Custom HTML** block to the page:

```html
<eg-events>[egj_calendar max_events="50"]</eg-events>
```

## Search engines: keep the shortcode inside

The component loads its data with JavaScript. Many crawlers do not run JavaScript, so the shortcode `[egj_calendar]` of the calendar plugin stays inside the element: WordPress puts the events into the HTML source, the component replaces them in the browser.

- Both lists come from the same calendar, nothing has to be maintained twice.
- Without JavaScript, while loading and if the API fails, the list of the shortcode stays visible.
- `max_events`: 20 by default, 100 at most.
- Check after publishing: the page source (Ctrl+U) must contain the event titles, not the text `[egj_calendar ...]`.

`<eg-events></eg-events>` without content works too, but is not visible to crawlers without JavaScript.

## Attributes

| Attribute | Values | Default |
| --- | --- | --- |
| `view` | `list`, `calendar` - view shown first | `list` |
| `src` | URL of another events endpoint (same JSON format) | `https://erfindergeist.org/wp-json/erfindergeist/v2/events` |

## Categories and places (`tags.json`)

Hashtags in the event description are resolved with `https://share.erfindergeist.org/config/tags.json`, maintained in the GUI tab **Tags** - no code change needed:

| `tags.json` | Used for |
| --- | --- |
| `description_tags.<key>.label` | Category name in the filter |
| `description_tags.<key>.description` | Text in the event details |
| `location_tags.<key>.location` | Place name in the "Anderer Ort" note (every location tag except `awo`), fallback if the event has no location |

Every description tag becomes a category; events without one are listed as "Weitere". If `tags.json` cannot be loaded, the events are shown without categories.

Icon and info page link are not part of `tags.json`. They are optional and live in `TAG_EXTRAS` inside `eg-events.js`, the color is the CSS rule `.eg-ev-c-<key>`. Without an entry a tag gets the neutral calendar icon.

## Notes

- The page needs its own `<h1>`: months are `<h2>`, events `<h3>`.
- Times are always shown in Europe/Berlin, regardless of the visitor's time zone.
- Brings its own prefixed styles (`.eg-ev-*`) and uses the `--color-*` variables of the page if present, including dark mode via `data-theme="dark"`.
- Layout depends on the width of the container, not of the browser window.
- Test pages: `share/test/` (local only), see [share/CLAUDE.md](../../CLAUDE.md).
- Browser support: all modern browsers (container queries: Chrome 105+, Firefox 110+, Safari 16+).
