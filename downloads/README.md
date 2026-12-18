# downloads

Generates the PDFs (event schedules, forms, notices, activity reports) for **Erfindergeist Jülich e.V.**,
published at [share.erfindergeist.org](https://share.erfindergeist.org/). Formerly the separate repo `pdf-generator`.
Events are fetched live from [erfindergeist.org](https://erfindergeist.org).

## Prerequisites

- [Podman](https://podman.io) with `podman-compose` **or** [Docker](https://www.docker.com) with `docker compose`

## Generate PDFs

Run all commands in this folder (`cd downloads`).

build once

```bash
podman compose build --no-cache
```

generate pdf:

```bash
podman compose up --build --force-recreate
```

The finished PDFs will be placed in the `output/` folder:

| File | Format | Content |
| --- | --- | --- |
| `Verein/terminuebersicht_hoch.pdf` | A4 Portrait | next 7 events |
| `Verein/terminuebersicht_quer.pdf` | A4 Landscape | next 5 events |
| `Angebote/Repaircafe/termine_repaircafe_hoch.pdf` | A4 Portrait | Repair Café - all events |
| `Angebote/Repaircafe/termine_repaircafe_quer.pdf` | A4 Landscape | Repair Café - all events |
| `Angebote/Repaircafe/repaircafe_haftungsbegrenzung.pdf` | A4 Landscape | Repair Café liability waiver (2× A5) |
| `Angebote/Repaircafe/repaircafe_laufzettel.pdf` | A4 Landscape | Repair Café repair tracking form (2× A5) |
| `Verein/Compliance/datenschutz.pdf` | A4 Portrait | Repair Café privacy notice |
| `Verein/Compliance/videoueberwachung.pdf` | A4 Portrait | Hinweisschild Videoüberwachung (Art. 13 DSGVO) |
| `Verein/vereinssatzung.pdf` | A4 Portrait | Vereinssatzung Erfindergeist Jülich e.V. |
| `Angebote/Werkstatt/einweisung_werkstatt.pdf` | A4 Portrait | Einweisungsbestätigung &amp; Haftungsausschluss Offene Werkstatt |
| `Angebote/Werkstatt/verhaltensregeln.pdf` | A4 Portrait | Verhaltensregeln Offene Werkstatt |
| `Verein/Vorlagen/kassenpruefbericht.pdf` | A4 Portrait | Kassenprüfbericht (Formular) |
| `Verein/Vorlagen/unterschriften_mitgliederversammlung.pdf` | A4 Portrait | Unterschriftenliste Mitgliederversammlung |
| `Verein/Taetigkeitsnachweise/taetigkeitsnachweis_{year}.pdf` | A4 Portrait | Tätigkeitsnachweis je Geschäftsjahr (aus Vereinschronik) |

## Configuration

The API URL is set as `TERMINE_JSON_URL` in a `.env` file, which is required before the first run.
`.env.example` points to the live data from erfindergeist.org:

```bash
cp .env.example .env
```

The Tätigkeitsnachweise are built from `chronicle.json` and `links.json`, which are loaded directly from the
public Nextcloud share on cloud.erfindergeist.org (`Public/Configs`, URL in `src/fetch.py`).

The HTML templates and their two stylesheets (`paper.css`, `style.css`) are loaded from the same share
(`Public/Templates`) on every run. Changes there take effect on the next run, without a commit.
How to add a new template is described in [downloads_template_plan.md](downloads_template_plan.md) (German).

## Automated Generation

The `downloads` job in `.github/workflows/deploy-share.yml` renders the PDFs and uploads them to `downloads/`
on share.erfindergeist.org. It runs on pushes to main that change `share/` or `downloads/`, every night at
02:00 UTC and via the **Veroeffentlichen** button in the GUI.
The Monday run also publishes a [Release](https://github.com/ErfindergeistJuelichOfficial/website/releases) with all PDFs.

To start it manually: **Actions > 🚀 Deploy Share (Code, Configs, Galerie, PDFs (Downloads)) > Run workflow** (no release).

## VS Code Extensions

The repo recommends two extensions for this folder (`.vscode/extensions.json`):

- **[PDF Preview](https://marketplace.visualstudio.com/items?itemName=tomoki1207.pdf)** (`tomoki1207.pdf`) - preview generated PDFs directly in the editor without leaving VS Code.
- **[Jinja](https://marketplace.visualstudio.com/items?itemName=samuelcolvin.jinjahtml)** (`samuelcolvin.jinjahtml`) - syntax highlighting for the Jinja2 HTML templates (in a folder named `templates`), suppresses false HTML error markers caused by `{{ }}` and `{% %}` expressions.

---

[erfindergeist.org](https://erfindergeist.org) · [kontakt@erfindergeist.org](mailto:kontakt@erfindergeist.org)
