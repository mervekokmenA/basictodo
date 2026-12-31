"""Generates the original sounds."""
import math, os, struct, wave

NOTES = {'tap': [660], 'pour': [320, 390], 'coin': [880, 1320], 'bad': [220, 160], 'win': [523, 659, 784, 1047]}
os.makedirs('assets/sfx', exist_ok=True)
for name, notes in NOTES.items():
    rate, per = 22050, 22050 * 8 // 100
    frames = b''.join(struct.pack('<h', int(math.sin(2 * math.pi * f * (n * per + i) / rate) * (1 - i / per) * 9000))
                      for n, f in enumerate(notes) for i in range(per))
    with wave.open(f'assets/sfx/{name}.wav', 'wb') as w:
        w.setparams((1, 2, rate, 0, 'NONE', ''))
        w.writeframes(frames)
