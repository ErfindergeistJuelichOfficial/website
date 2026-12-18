import pathlib
import shutil
import tempfile
from datetime import datetime

from dotenv import load_dotenv
from jinja2 import FileSystemLoader
from jinja2.sandbox import SandboxedEnvironment
from weasyprint import HTML

load_dotenv()

from fetch import fetch, fetch_chronicle, fetch_templates, MONTHS_DE  # noqa: E402 — after load_dotenv

OUTPUT_DIR = pathlib.Path(__file__).parent.parent / "output"
OUTPUT_DIR.mkdir(exist_ok=True)
for _item in OUTPUT_DIR.iterdir():
    shutil.rmtree(_item) if _item.is_dir() else _item.unlink()
OUTPUT_WERKSTATT = OUTPUT_DIR / "Angebote" / "Werkstatt"
OUTPUT_WERKSTATT.mkdir(parents=True, exist_ok=True)
OUTPUT_REPAIRCAFE = OUTPUT_DIR / "Angebote" / "Repaircafe"
OUTPUT_REPAIRCAFE.mkdir(parents=True, exist_ok=True)
OUTPUT_VEREIN = OUTPUT_DIR / "Verein"
OUTPUT_VEREIN.mkdir(exist_ok=True)
OUTPUT_COMPLIANCE = OUTPUT_VEREIN / "Compliance"
OUTPUT_COMPLIANCE.mkdir(exist_ok=True)
OUTPUT_TAETIGKEITSNACHWEISE = OUTPUT_VEREIN / "Taetigkeitsnachweise"
OUTPUT_TAETIGKEITSNACHWEISE.mkdir(exist_ok=True)
OUTPUT_VORLAGEN = OUTPUT_VEREIN / "Vorlagen"
OUTPUT_VORLAGEN.mkdir(exist_ok=True)

_templates_tmp = tempfile.TemporaryDirectory()
TEMPLATES_DIR = pathlib.Path(_templates_tmp.name)
fetch_templates(TEMPLATES_DIR)

# Sandbox: the templates come from outside the repo and must not run arbitrary Python
env = SandboxedEnvironment(loader=FileSystemLoader(str(TEMPLATES_DIR)))
template_termine = env.get_template("termine.html")
template_rc = env.get_template("termine_repaircafe.html")
template_taetigkeitsnachweis = env.get_template("taetigkeitsnachweis.html")

heute = datetime.now().strftime("%d.%m.%Y")
termine = fetch()
repaircafe = [t for t in termine if "#repaircafe" in t.get("tags", [])]

# (dateiname, template, orientierung, events, termine_pro_seite, alle_seiten, out_dir)
CONFIGS = [
    ("terminuebersicht_hoch.pdf",    template_termine, "portrait",  termine,    7,  False, OUTPUT_VEREIN),
    ("terminuebersicht_quer.pdf",    template_termine, "landscape", termine,    5,  False, OUTPUT_VEREIN),
    ("termine_repaircafe_hoch.pdf",  template_rc,      "portrait",  repaircafe, 15, True,  OUTPUT_REPAIRCAFE),
    ("termine_repaircafe_quer.pdf",  template_rc,      "landscape", repaircafe, 10, True,  OUTPUT_REPAIRCAFE),
]


def _chunk(lst, size):
    return [lst[i:i + size] for i in range(0, len(lst), size)]


def _render(tmpl, chunks, orientation):
    html_str = tmpl.render(chunks=chunks, orientation=orientation, erstellt=heute)
    return HTML(string=html_str, base_url=str(TEMPLATES_DIR)).render()


for filename, tmpl, orientation, events, per_page, alle, out_dir in CONFIGS:
    if alle:
        chunks = _chunk(events, per_page)
    else:
        chunks = [events[:per_page]]
    doc = _render(tmpl, chunks, orientation)
    doc.write_pdf(str(out_dir / filename))
    total = sum(len(c) for c in chunks)
    pages = len(doc.pages)
    print(f"  {out_dir.relative_to(OUTPUT_DIR)}/{filename} ({total} Termine, {pages} Seite{'n' if pages > 1 else ''})")

STATIC_TEMPLATES = [
    ("repaircafe_haftungsbegrenzung", OUTPUT_REPAIRCAFE),
    ("repaircafe_laufzettel",         OUTPUT_REPAIRCAFE),
    ("datenschutz",                   OUTPUT_COMPLIANCE),
    ("videoueberwachung",             OUTPUT_COMPLIANCE),
    ("vereinssatzung",                OUTPUT_VEREIN),
    ("einweisung_werkstatt",          OUTPUT_WERKSTATT),
    ("verhaltensregeln",              OUTPUT_WERKSTATT),
    ("kassenpruefbericht",            OUTPUT_VORLAGEN),
    ("unterschriften_mitgliederversammlung", OUTPUT_VORLAGEN),
]

for name, out_dir in STATIC_TEMPLATES:
    tmpl = env.get_template(f"{name}.html")
    doc = HTML(string=tmpl.render(erstellt=heute), base_url=str(TEMPLATES_DIR)).render()
    doc.write_pdf(str(out_dir / f"{name}.pdf"))
    pages = len(doc.pages)
    print(f"  {out_dir.name}/{name}.pdf (statisch, {pages} Seite{'n' if pages > 1 else ''})")

chronicle_by_year = fetch_chronicle()
chronicle_count = 0
for year, events in chronicle_by_year.items():
    months = []
    for month_num in range(1, 13):
        month_events = [e for e in events if e["monat_num"] == month_num]
        if month_events:
            months.append((MONTHS_DE[month_num - 1], month_events))
    html_str = template_taetigkeitsnachweis.render(
        year=year,
        months=months,
        total=len(events),
        erstellt=heute,
    )
    doc = HTML(string=html_str, base_url=str(TEMPLATES_DIR)).render()
    filename = f"taetigkeitsnachweis_{year}.pdf"
    doc.write_pdf(str(OUTPUT_TAETIGKEITSNACHWEISE / filename))
    pages = len(doc.pages)
    print(f"  Verein/Taetigkeitsnachweise/{filename} ({len(events)} Einträge, {pages} Seite{'n' if pages > 1 else ''})")
    chronicle_count += 1

print(f"\nFertig — {len(CONFIGS) + len(STATIC_TEMPLATES) + chronicle_count} PDFs in {OUTPUT_DIR}")
