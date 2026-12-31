"""Generates the original sounds and icons. Needs Pillow."""
import math, os, struct, wave, json
from PIL import Image, ImageDraw

NOTES = {'tap': [660], 'pour': [320, 390], 'coin': [880, 1320], 'bad': [220, 160], 'win': [523, 659, 784, 1047]}
os.makedirs('assets/sfx', exist_ok=True)
for name, notes in NOTES.items():
    rate, per = 22050, 22050 * 8 // 100
    frames = b''.join(struct.pack('<h', int(math.sin(2 * math.pi * f * (n * per + i) / rate) * (1 - i / per) * 9000))
                      for n, f in enumerate(notes) for i in range(per))
    with wave.open(f'assets/sfx/{name}.wav', 'wb') as w:
        w.setparams((1, 2, rate, 0, 'NONE', ''))
        w.writeframes(frames)

def art(game):
    bg = {'cay': (176, 58, 46), 'coffee': (0, 121, 107), 'basket': (94, 125, 50)}[game]
    m = Image.new('RGB', (1024, 1024), bg)
    d = ImageDraw.Draw(m)
    p = lambda pts, c: d.polygon([(x * 2, y * 2) for x, y in pts], fill=c)
    if game == 'cay':
        p([(160, 90), (352, 90), (300, 230), (352, 370), (310, 410), (202, 410), (160, 370), (212, 230)], 'white')
        p([(182, 140), (330, 140), (292, 230), (336, 365), (300, 395), (212, 395), (176, 365), (220, 230)], (204, 90, 30))
        d.ellipse([220, 780, 804, 900], fill=(255, 205, 80))
    elif game == 'coffee':
        p([(140, 120), (372, 120), (330, 430), (182, 430)], 'white')
        d.rectangle([250, 180, 774, 270], fill=(62, 39, 35))
        p([(155, 210), (357, 210), (340, 330), (172, 330)], (168, 116, 76))
    else:
        d.arc([280, 160, 744, 680], 180, 360, fill=(60, 40, 30), width=44)
        p([(90, 220), (422, 220), (370, 430), (142, 430)], (185, 121, 63))
        for y in (550, 670, 770):
            d.line([(230, y), (794, y)], fill=(120, 75, 35), width=24)
    return m

for g in ['cay', 'coffee', 'basket']:
    os.makedirs(f'assets/games/{g}', exist_ok=True)
    art(g).save(f'assets/games/{g}/icon.png')
