# PDF → HTML-Template: Leitfaden

Prozess um ein bestehendes PDF-Dokument als HTML-Template in `downloads/` aufzunehmen,
damit es automatisch bei `podman compose up` (aus `downloads/`) und im CI-Release mitgeneriert wird.

---

> **Wichtig:** Bei der Umsetzung eines PDFs als HTML-Template dürfen **Inhalt, Text und Wortlaut** der umzuwandelnden Dokumente vorerst **nicht verändert** werden. Der Inhalt muss das Original 1:1 wiedergeben. Das Aussehen (Rand, Schrift, Abstände) folgt dagegen dem gemeinsamen Design System, nicht dem Original.

---

## Checkliste

1. **PDF lesen** - Claude Code kann `.pdf`-Dateien direkt lesen und visualisieren
2. **Layout analysieren** - statisch oder dynamisch? (siehe Entscheidungsbaum)
3. **Template erstellen** - `<name>.html` (Design System beachten, vorhandene Klassen aus `style.css` nutzen, kein CSS im HTML) und in die Cloud nach `Public/Templates` hochladen
4. **`src/main.py` eintragen** - statisch in `STATIC_TEMPLATES`, dynamisch in `CONFIGS`
5. **`downloads/README.md` updaten** - neue Zeile in der Ausgabetabelle
6. **`.github/workflows/deploy-share.yml` updaten** - neue Zeile in der Release-Body-Tabelle

---

## Entscheidungsbaum: Statisch oder Dynamisch?

```text
Braucht das Dokument Termine/Event-Daten aus der API?
│
├─ Nein → Statisches Template
│          └─ Kein chunks-Rendering, kein orientation-Parameter nötig
│             → Eintrag in STATIC_TEMPLATES-Liste in main.py
│
└─ Ja  → Dynamisches Template (wie termine.html / termine_repaircafe.html)
           └─ chunks-Variable, orientation-Parameter
              → Eintrag in CONFIGS-Liste in main.py
```

---

## Design System

Alle Templates verwenden diese einheitlichen Werte. Einzige Ausnahme sind die Terminplakate
(Klasse `.poster`): gleicher Rand, aber 11pt Schrift und Caveat für Titel.

| Eigenschaft | Wert |
| --- | --- |
| Font | `Arial, Helvetica, sans-serif` |
| Body-Größe | `9pt` |
| Seitenrand | `15mm` |
| Body-Farbe | `#111` |
| Line-height | `1.4` |
| Titel (h1) | `13pt`, fett, zentriert |
| Abschnittsüberschriften (h2) | `11pt`, fett |
| Beschriftungen / Stand | `8pt #555` |
| Absatzabstand | `margin-bottom: 3mm` |
| Unterschrifts-Linie | `border-bottom: 1px solid #111`, `height: 9mm` |
| Unterschrifts-Label | `8pt #555` |

Die Werte stehen in `paper.css` und `style.css` (in der Cloud neben den Templates).
Regeln dazu stehen in `downloads/CLAUDE.md` im Abschnitt „CSS“.

---

## Vorlage: Statisches Template

Für Formulare, Aushänge, Merkblätter - kein Event-Feed.

```html
<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<link rel="stylesheet" href="paper.css">
<link rel="stylesheet" href="style.css">
</head>
<body data-title="Titel für die Fußzeile">
  <!-- Inhalt hier -->
  <div class="stand">Stand: {{ erstellt }}</div>
</body>
</html>
```

Für Querformat `class="landscape"` am `<body>` ergänzen (dann ohne Fußzeile, `data-title` entfällt).

**main.py-Ergänzungen:**

```python
# In STATIC_TEMPLATES eintragen (Name ohne Erweiterung, Zielordner):
STATIC_TEMPLATES = [
    ...
    ("xyz", OUTPUT_VEREIN),
]
```

In `main.py` ist sonst nichts nötig - die Schleife übernimmt Laden, Rendern und Ausgabe automatisch.

---

## Vorlage: Dynamisches Template

Für Inhalte die sich aus dem Event-Feed ergeben (wie termine.html / termine_repaircafe.html).

```html
<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<link rel="stylesheet" href="paper.css">
<link rel="stylesheet" href="style.css">
</head>
<body class="poster {{ orientation }}">
{% for chunk in chunks %}
{% if not loop.first %}<div class="page-break"></div>{% endif %}
{% for t in chunk %}
  <!-- t.titel, t.datum, t.zeit, t.ort, t.beschreibung, t.tags -->
{% endfor %}
{% endfor %}
</body>
</html>
```

**main.py-Ergänzungen:**

```python
# Oben:
template_neu = env.get_template("neu.html")

# In CONFIGS hinzufügen:
# (dateiname,      template,     orientierung,  events,   pro_seite, alle_seiten, zielordner)
("neu_hoch.pdf",   template_neu, "portrait",    termine,  7,         False,       OUTPUT_VEREIN),
("neu_quer.pdf",   template_neu, "landscape",   termine,  5,         False,       OUTPUT_VEREIN),
```

---

## Assets (Webserver)

Alle Assets liegen auf `https://share.erfindergeist.org/` - lokaler `assets/`-Ordner existiert nicht mehr.

| Asset | URL |
| --- | --- |
| Erfindergeist-Logo (breit) | `https://share.erfindergeist.org/img/logo_with_typeface_wide.svg` |
| Erfindergeist-Schriftzug | `https://share.erfindergeist.org/img/logo.svg` |
| Repair-Café-Logo | `https://share.erfindergeist.org/img/RC_blueorange.png` |
| QR-Code Linktree | `https://share.erfindergeist.org/qr/qr_link_to_linktree_H30_stl.svg` |
| Caveat Bold (Font) | `https://share.erfindergeist.org/fonts/Caveat-Bold.ttf` |
| Caveat Regular (Font, derzeit ungenutzt) | `https://share.erfindergeist.org/fonts/Caveat-Regular.ttf` |

Bilder in Templates direkt als absolute URL einbinden. Caveat ist in `style.css` bereits eingebunden.

---

## Bereits vorhandene Templates

Zielordner der PDFs: siehe Tabelle in `README.md`.

| Template | Output | Beschreibung |
| --- | --- | --- |
| `termine.html` | `terminuebersicht_hoch.pdf` / `terminuebersicht_quer.pdf` | Plakat, nächste Termine, 1 Seite |
| `termine_repaircafe.html` | `termine_repaircafe_hoch.pdf` / `termine_repaircafe_quer.pdf` | Plakat, alle Repair-Café-Termine, ggf. mehrseitig |
| `taetigkeitsnachweis.html` | `taetigkeitsnachweis_{year}.pdf` | Sonderfall: eigene Schleife in `main.py`, Daten aus `chronicle.json` und `links.json` |
| `repaircafe_haftungsbegrenzung.html` | `repaircafe_haftungsbegrenzung.pdf` | Statisches Formular, 2× A5 auf A4 Quer |
| `repaircafe_laufzettel.html` | `repaircafe_laufzettel.pdf` | Statisches Formular, 2× A5 auf A4 Quer |
| `datenschutz.html` | `datenschutz.pdf` | Statisches Dokument, A4 Hoch |
| `videoueberwachung.html` | `videoueberwachung.pdf` | Statisches Dokument, A4 Hoch |
| `vereinssatzung.html` | `vereinssatzung.pdf` | Statisches Dokument, A4 Hoch, mehrseitig |
| `einweisung_werkstatt.html` | `einweisung_werkstatt.pdf` | Statisches Formular, A4 Hoch |
| `verhaltensregeln.html` | `verhaltensregeln.pdf` | Statisches Dokument, A4 Hoch |
| `kassenpruefbericht.html` | `kassenpruefbericht.pdf` | Statisches Formular, A4 Hoch, 2 Seiten |
| `unterschriften_mitgliederversammlung.html` | `unterschriften_mitgliederversammlung.pdf` | Statisches Formular, A4 Hoch |
