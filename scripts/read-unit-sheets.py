"""
The client's unit sheets, read into one file the floor-plan script takes
(2026-11-24).

    python -I scripts/read-unit-sheets.py "<FinalData folder>"

The handoff (RED-HILLS-HANDOFF.md, beside the sheets) names one approved
workbook per building; the older ones in B01 would repeat its units, so only
the approved one is read. Every row of `Units` and `Rooms` is kept as the sheet
gives it — codes as text, missing values as null — in
assets/floor-plans/units.json. The shared drive is only read.

Needs openpyxl.
"""
import json
import os
import sys

import openpyxl

APPROVED = {
    'b01': 'B01/B01-Typical.xlsx',
    'b02': 'B02/B02-Units.xlsx',
    'b03': 'B03/B03-Units.xlsx',
    'b04': 'B04/B04-Units.xlsx',
    'b08': 'B08/B08-Units.xlsx',
}


def client_code(row):
    """
    The client's own spelling of a flat's code (2026-11-25, the user: write
    "801B/" as the client does). The handoff's sheets spell the client's
    trailing slash out as "-slash" (B08-08-801B-slash, for 08-801B/), which
    the visitor would read on the plans; the slash goes back.
    """
    code = row.get('Code')
    if isinstance(code, str) and code.endswith('-slash'):
        row['Code'] = code[: -len('-slash')] + '/'
    return row


def rows(sheet):
    found = list(sheet.iter_rows(values_only=True))
    head = [str(name).strip() for name in found[0]]
    return [client_code(dict(zip(head, row))) for row in found[1:] if row and row[0] is not None]


def main():
    if len(sys.argv) < 2:
        sys.exit('Say where the delivery is: python -I scripts/read-unit-sheets.py "<FinalData folder>"')
    delivery = sys.argv[1]
    out = {}
    for building, workbook in APPROVED.items():
        book = openpyxl.load_workbook(os.path.join(delivery, workbook), read_only=True, data_only=True)
        out[building] = {
            'folder': os.path.dirname(workbook),
            'units': rows(book['Units']),
            'rooms': rows(book['Rooms']),
        }
        print(f"{building}: {len(out[building]['units'])} units, {len(out[building]['rooms'])} rooms")
    target = os.path.join(os.path.dirname(__file__), '..', 'assets', 'floor-plans', 'units.json')
    os.makedirs(os.path.dirname(target), exist_ok=True)
    with open(target, 'w', encoding='utf-8') as file:
        json.dump(out, file, ensure_ascii=False, indent=1, default=str)
        file.write('\n')


main()
