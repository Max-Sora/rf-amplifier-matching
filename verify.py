import csv
from pathlib import Path


def rows(name):
    with open(name, newline='', encoding='utf-8-sig') as f:
        return list(csv.DictReader(f))


for name, gain, failures in [('focus', 13.14, 19), ('wide', 10.77, 250)]:
    curve = rows(f'data/{name}.csv')
    assert len(curve)==37
    gt = next(float(r['GT_dB']) for r in curve if float(r['MHz'])==1900)
    samples = [float(r['min_mu']) for r in rows('data/tolerance.csv') if r['design']==name]
    assert round(gt, 2)==gain and len(samples)==250 and sum(v<1 for v in samples)==failures
    print(name, gt, 'dB at 1900 MHz, trials below unity:', failures)
assert sum(float(r['factor'])==1 for r in rows('data/power.csv'))==102
assert [round(float(r['P1_out_dBm']), 2) for r in rows('data/compression.csv')]==[12.40,14.78]
print('BC337-25: 102 points, output P1dB 12.40 and 14.78 dBm')
