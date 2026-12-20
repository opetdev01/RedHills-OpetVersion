"""
The plans of B05, B07, B09 and B10, read from the client's PowerPoints
(2026-12-13). These four came as slide decks only, with no unit sheet, floor
picture or flat outline like the first five (FinalData, RED-HILLS-HANDOFF.md).
So this script makes the same files from the decks:

    python -I scripts/read-unit-slides.py "<folder with the .pptx files>"
    node scripts/take-floor-plans.mjs "<FinalData folder>"
    node scripts/write-flat-facts.mjs
    npm run scenes

Each deck has, for each floor, an overview slide ("Bxx Plan"): the floor's
picture, the floor's name, and each flat's code. It then has one slide per
flat. That slide carries the same picture as a key plan, and a "Key Highlight"
box drawn round the flat. The box's corners, taken as fractions of the key
plan, are the flat's outline on the floor's picture. They are read from the
slide and never typed here. They are boxes, so two flats can overlap a little
where a flat is not a rectangle. The flat's slide also gives its type and area.

- A flat's code is the client's: "G5A" on the ground floor is B05-G0-5A, as in
  B08, and "501A" is B05-05-501A, as in B01.
- B05's later deck ("NEW CODES", 2026-12-20) names its floors by the codes: G0,
  G1, 501, 502, 503. Its flats are the same, each code one floor down: "G1-5A" is
  B05-G1-5A, and "501A" is now on our First floor, as in B01. A later deck is
  read instead of the earlier one when both are in the folder.
- A picture used by more than one floor (B07's second and third) is a
  "Typical" one, like the first five's.
- A duplex (B09 and B10) is drawn on the floor of its slide, which is its
  upper level. Its lower level has no box on the plan below.
- A deck whose lowest floor is a basement (B09 and B10) has every floor named
  one up: its basement is our Ground, its ground our First, and so on (the
  user, 2026-12-14). It is how the client's own codes count: G9A is on that
  lowest floor, 901A on the next, 903A on the top.
- None of the decks gives a room's size, so no flat has rooms. The decks give
  no sale status either. The user set every flat to Blocked (2026-12-13) until
  the sales team says otherwise.

Writes .capture/slides-delivery/<Bxx>/ (Floors/, Units/) in the handoff's
layout, and adds the four buildings to assets/floor-plans/units.json with
`root` pointing there. The decks are only read.

Needs Pillow.
"""
import json
import os
import re
import sys
import zipfile

from PIL import Image

DECKS = {
    'b05': 'B.05',
    'b07': 'B.0.7',
    'b09': 'B.09',
    'b10': 'B.10',
}
FLOORS = {'BASEMENT': 'Basement', 'GROUND': 'Ground', 'FIRST': 'First', 'SECOND': 'Second', 'THIRD': 'Third', 'FOURTH': 'Fourth'}
# B05's later deck: a floor by its number, G0 and G1, then 501, 502, 503.
NUMBERED = {'G0': 'Ground', 'G1': 'G1', '01': 'First', '02': 'Second', '03': 'Third'}
LATER = 'NEW CODES'
ROOT = os.path.join(os.path.dirname(__file__), '..')


def floor_in(words):
    """Our name for the floor a slide's words say, by its word or its number."""
    words = words.upper()
    word = next((word for word in FLOORS if re.search(rf'\b{word}\b', words)), None)
    if word:
        return FLOORS[word]
    number = re.search(r'\b(G\d|\d{3,4})\s+FLOOR\b', words)
    return NUMBERED.get(number.group(1)[-2:]) if number else None


def from_the_ground(floors, units):
    """A building with a basement, its floors named one up, so its lowest is Ground."""
    if not any(floor['floor'] == 'Basement' for floor in floors):
        return
    order = list(FLOORS.values())
    for floor in floors:
        floor['floor'] = order[order.index(floor['floor']) + 1]
    for unit in units:
        unit['Floor'] = order[order.index(unit['Floor']) + 1]


def shapes(xml):
    """Every picture and shape on a slide: name, box, picture link, text runs."""
    found = []
    for match in re.finditer(r'<p:(sp|pic)>(.*?)</p:\1>', xml, re.S):
        body = match.group(2)
        name = re.search(r'name="([^"]*)"', body).group(1)
        box = re.search(r'<a:off x="(-?\d+)" y="(-?\d+)"/><a:ext cx="(\d+)" cy="(\d+)"', body)
        link = re.search(r'r:embed="(rId\d+)"', body)
        cropped = 'srcRect' in body and re.search(r'srcRect [^/]*[ltrb]="\d', body)
        runs = [run.strip() for run in re.findall(r'<a:t>([^<]*)</a:t>', body) if run.strip()]
        found.append({
            'name': name,
            'box': [int(value) for value in box.groups()] if box else None,
            'link': link.group(1) if link else None,
            'cropped': bool(cropped),
            'runs': runs,
        })
    return found


def kind(word):
    """The deck's type in the first five sheets' words: 2 BED is 2 BR."""
    word = ' '.join(word.split()).upper()
    bed = re.match(r'(\d) BED( DUPLEX)?$', word)
    if bed:
        return f"{bed.group(1)} BR" + (' Duplex' if bed.group(2) else '')
    return {'STUDIO': 'Studio', 'DUPLEX': 'Duplex'}.get(word)


def code_of(building, label):
    """The client's code from the deck's label: G5A is B05-G0-5A, 501A is B05-05-501A."""
    number = building[1:]
    name = building.upper()
    if re.match(r'G\d-', label):
        return f'{name}-{label}'
    if label.startswith('G'):
        return f'{name}-G0-{label[1:]}'
    return f'{name}-{number}-{label}'


def read(deck_path, building, problems):
    deck = zipfile.ZipFile(deck_path)
    names = deck.namelist()
    count = len([name for name in names if re.fullmatch(r'ppt/slides/slide\d+\.xml', name)])
    floors = []  # each: {floor, media}
    units = []
    for number in range(1, count + 1):
        xml = deck.read(f'ppt/slides/slide{number}.xml').decode('utf8')
        links = dict(re.findall(r'Id="(rId\d+)"[^>]*Target="\.\./media/([^"]+)"', deck.read(f'ppt/slides/_rels/slide{number}.xml.rels').decode('utf8')))
        found = shapes(xml)
        overview = [shape for shape in found if re.fullmatch(r'B\d+ Plan', shape['name'])]
        words = ' '.join(run for shape in found for run in shape['runs']).upper()
        floor = floor_in(words)
        if overview:
            if not floor:
                problems.append(f'{building} slide {number}: a floor plan with no floor named')
                continue
            floors.append({'floor': floor, 'media': links[overview[0]['link']], 'slide': number})
            continue
        info = next((shape for shape in found if shape['name'] == 'Unit Info'), None)
        key = next((shape for shape in found if shape['name'] == 'Key Plan'), None)
        mark = next((shape for shape in found if shape['name'] == 'Key Highlight'), None)
        if not info:
            continue
        if not key or not mark or key['cropped']:
            problems.append(f'{building} slide {number}: a flat with no key plan box')
            continue
        runs = info['runs']
        # The flat's own floor is in its card: a duplex's slide also names its lower level.
        floor = floor_in(' '.join(runs))
        label = next((run for run in runs if re.fullmatch(r'(?:G\d-|G)?\d+[A-Z]', run)), None)
        area = next((float(found.group(1)) for found in (re.fullmatch(r'(\d+(?:\.\d+)?)(\s+AREA.*)?', run, re.S) for run in runs) if found), None)
        typed = next((kind(run) for run in runs if kind(run)), None)
        if not label or not floor:
            problems.append(f'{building} slide {number}: no code or floor in {runs}')
            continue
        kx, ky, kw, kh = key['box']
        mx, my, mw, mh = mark['box']
        box = [(mx - kx) / kw, (my - ky) / kh, (mx + mw - kx) / kw, (my + mh - ky) / kh]
        if min(box) < 0 or max(box) > 1:
            problems.append(f'{building} slide {number}: {label} has its box outside the key plan')
        units.append({
            'label': label,
            'Code': code_of(building, label),
            'Floor': floor,
            'Type': typed,
            'Gross area (m²)': area,
            'Availability': 'Blocked',
            'View': None,
            'PPT slide': number,
            'box': box,
            'key': links[key['link']],
        })
    return deck, floors, units


def main():
    if len(sys.argv) < 2:
        sys.exit('Say where the decks are: python -I scripts/read-unit-slides.py "<folder with the .pptx files>"')
    folder = sys.argv[1]
    problems = []
    target = os.path.join(ROOT, 'assets', 'floor-plans', 'units.json')
    with open(target, encoding='utf-8') as file:
        sheets = json.load(file)
    for building, mark in DECKS.items():
        decks = [name for name in os.listdir(folder) if name.lower().endswith('.pptx') and f' {mark}' in name]
        decks = [name for name in decks if LATER in name.upper()] or decks
        if len(decks) != 1:
            problems.append(f'{building}: {len(decks)} decks named "{mark}" in {folder}')
            continue
        deck, floors, units = read(os.path.join(folder, decks[0]), building, problems)
        from_the_ground(floors, units)
        out = os.path.join(ROOT, '.capture', 'slides-delivery', building.upper())
        os.makedirs(os.path.join(out, 'Floors'), exist_ok=True)
        os.makedirs(os.path.join(out, 'Units'), exist_ok=True)
        # A picture used by more than one floor is a Typical one.
        uses = {}
        for floor in floors:
            uses.setdefault(floor['media'], []).append(floor['floor'])
        pictures = {}
        for media, its in uses.items():
            stem = f"{its[0] if len(its) == 1 else 'Typical'}-{building.upper()}"
            image = Image.open(deck.open(f'ppt/media/{media}')).convert('RGB')
            image.save(os.path.join(out, 'Floors', f'{stem}.jpeg'), quality=82, optimize=True, progressive=True)
            pictures[media] = {'file': f'Floors/{stem}.jpeg', 'size': image.size, 'floors': its}
        by_floor = {floor['floor']: floor['media'] for floor in floors}
        rows = []
        for unit in units:
            media = by_floor.get(unit['Floor'])
            if not media:
                problems.append(f"{unit['Code']}: its floor {unit['Floor']} has no plan slide")
                continue
            width, height = pictures[media]['size']
            # The key plan is the floor's picture made smaller: same shape, so the box's fractions hold.
            key = Image.open(deck.open(f"ppt/media/{unit['key']}"))
            if abs(key.size[0] / key.size[1] - width / height) > 0.01:
                problems.append(f"{unit['Code']}: its key plan is not the floor's picture")
                continue
            left, top, right, bottom = (round(value) for value in (unit['box'][0] * width, unit['box'][1] * height, unit['box'][2] * width, unit['box'][3] * height))
            svg = f"Units/{unit['Code']}.svg"
            with open(os.path.join(out, svg), 'w', encoding='utf-8') as file:
                file.write(
                    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}">\n'
                    f'<g id="{unit["Code"]}" data-unit-code="{unit["Code"]}">'
                    f'<path id="{unit["Code"]}-outline" d="M {left} {top} L {right} {top} L {right} {bottom} L {left} {bottom} Z" '
                    'fill="#007c83" fill-opacity=".45" stroke="#006c73" stroke-width="3" stroke-linejoin="round"/></g>\n</svg>\n'
                )
            row = {name: value for name, value in unit.items() if name not in ('label', 'box', 'key')}
            row.update({'SVG file': svg, 'Floor JPEG': pictures[media]['file'], 'Additional SVG': None, 'Additional floor JPEG': None, 'Source code': unit['label']})
            rows.append(row)
        codes = [row['Code'] for row in rows]
        if len(set(codes)) != len(codes):
            problems.append(f'{building}: a code is used twice')
        sheets[building] = {'folder': building.upper(), 'root': os.path.relpath(out, ROOT).replace(os.sep, '/'), 'units': rows, 'rooms': []}
        print(f"{building}: {len(rows)} flats on {len(pictures)} pictures ({', '.join(p['file'] for p in pictures.values())})")
    if problems:
        sys.exit('\n'.join(problems))
    with open(target, 'w', encoding='utf-8') as file:
        json.dump(sheets, file, ensure_ascii=False, indent=1, default=str)
        file.write('\n')


main()
