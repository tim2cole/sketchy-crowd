"""The lobby tune: 16 bars of original swing in F, played by numpy.   python tools/music.py   (needs numpy, lameenc)

The file holds the loop plus 2 more seconds of it, so the TV can loop from 0.5 s to 0.5 s + LOOP
without a gap, however much padding its MP3 decoder adds.
"""
import os
import numpy as np, lameenc

SR, BPM, BARS = 44100, 126, 16
BEAT = 60 / BPM
N = round(BARS * 4 * BEAT * SR)  # the loop is N / SR = 30.476 s; tv.js needs the same number
mix = np.zeros((N, 2))
rng = np.random.default_rng(7)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def put(beat, sound, vol, pan=0.0):
    """Add a sound, wrapping its tail round to the start so the loop has no seam."""
    i = (round(beat * BEAT * SR) + np.arange(len(sound))) % N
    np.add.at(mix, i, sound[:, None] * vol * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]))

def shape(n, attack, decay):
    t = np.arange(n) / SR
    return t, np.minimum(1, t / attack) * np.exp(-t / decay) * np.minimum(1, (n / SR - t) / .02)

def bass(m, beats):
    t, e = shape(int(beats * BEAT * SR), .006, .45)
    f = 2 * np.pi * hz(m) * t
    return e * (np.sin(f) + .5 * np.sin(2 * f) * np.exp(-t / .2) + .22 * np.sin(3 * f) * np.exp(-t / .09)) + .15 * np.exp(-t / .006) * rng.normal(size=len(t))

def keys(m, beats):
    t, e = shape(int((beats + .25) * BEAT * SR), .004, .7)
    f = 2 * np.pi * hz(m) * t
    return e * np.sin(f + 1.1 * np.exp(-t / .25) * np.sin(f) + .25 * np.exp(-t / .04) * np.sin(14 * f))

def vibes(m):
    t, e = shape(int(1.6 * SR), .002, .55)
    f = 2 * np.pi * hz(m) * t
    return e * (1 + .25 * np.sin(2 * np.pi * 5.2 * t)) * (np.sin(f) + .22 * np.sin(4 * f) * np.exp(-t / .12))

def noise(seconds, decay, low):
    t, e = shape(int(seconds * SR), .002, decay)
    spec = np.fft.rfft(rng.normal(size=len(t)))
    freq = np.fft.rfftfreq(len(t), 1 / SR)
    return e * np.fft.irfft(spec * np.clip((freq - low) / 1500, 0, 1) * np.clip((15000 - freq) / 4000, 0, 1), len(t))

F, D, G, C, Bb, Bo = 'F', 'D', 'G', 'C', 'Bb', 'Bo'
CHORDS = {  # bass root, chord tones for the bass, piano voicing
    F: (41, [0, 4, 7, 9], [57, 60, 62, 67]), D: (38, [0, 4, 7, 10], [54, 60, 64, 69]), G: (43, [0, 3, 7, 10], [58, 62, 65, 69]),
    C: (36, [0, 4, 7, 10], [58, 62, 64, 69]), Bb: (46, [0, 4, 7, 9], [58, 62, 65, 67]), Bo: (47, [0, 3, 6, 9], [59, 62, 65, 68])}
SONG = [F, F, D, D, G, G, C, C, F, F, D, D, G, C, F, F, Bb, Bb, Bo, Bo, F, F, D, D, G, G, C, C, F, D, G, C]  # two a bar
_ = .67  # the swung offbeat
TUNE = [[(0, 72), (_, 74), (1, 77), (2 + _, 81)], [(0, 81), (_, 78), (1 + _, 74)], [(0, 70), (_, 74), (1, 77), (2 + _, 82)], [(0, 79), (_, 76), (1 + _, 72), (3, 74)],
    [(0, 72), (_, 74), (1, 77), (2 + _, 81)], [(0, 81), (_, 84), (1 + _, 78)], [(0, 82), (_, 79), (1 + _, 77), (2, 76), (2 + _, 74), (3 + _, 72)], [(0, 77), (1 + _, 77)],
    [(_, 74), (1, 77), (1 + _, 79), (2 + _, 82)], [(_, 74), (1, 77), (1 + _, 80), (2 + _, 83)], [(0, 84), (_, 81), (1 + _, 77)], [(0, 78), (_, 81), (1 + _, 84), (2 + _, 81)],
    [(0, 82), (_, 79), (1 + _, 74)], [(0, 76), (_, 79), (1 + _, 82), (2 + _, 79)], [(0, 81), (_, 77), (1 + _, 72)], []]

for h, name in enumerate(SONG):  # walking bass: chord tone on the strong beat, step toward the next root
    root, tones, voicing = CHORDS[name]
    after = CHORDS[SONG[(h + 1) % len(SONG)]][0]
    held = SONG[h - 1] == name and h % 2
    first = root + (tones[2] if held else 0)
    second = root + tones[1] if after == root else after + (1 if first > after else -1)
    put(h * 2, bass(first, 1), .19); put(h * 2 + 1, bass(second, .95), .16)
    if h % 2 == 0 or SONG[h - 1] != name:  # piano: a "Charleston" stab, answered off the beat
        for at, length, vol in ((0, .9, .075), (1 + _, .4, .06)):
            for m in voicing: put(h * 2 + at, keys(m, length), vol, -.35)
for bar, notes in enumerate(TUNE):
    for at, m in notes: put(bar * 4 + at, vibes(m), .17 + .01 * rng.random(), .3)
for beat in range(BARS * 4):  # ride cymbal "ding, ding-a-ding", brushes on 2 and 4
    put(beat, noise(.5, .13, 6000), .055 if beat % 2 else .040, .45)
    if beat % 2:
        put(beat + _, noise(.3, .07, 6500), .030, .45)
        put(beat, noise(.22, .06, 1200), .060, -.1)

mix = np.tanh(mix * 1.6) ; mix *= .8 / np.abs(mix).max()
if __name__ == '__main__':
    out = np.concatenate([mix, mix[:2 * SR]])
    e = lameenc.Encoder(); e.set_bit_rate(112); e.set_in_sample_rate(SR); e.set_channels(2); e.set_quality(2); e.silence()
    data = e.encode((out * 32767).astype(np.int16).tobytes()) + e.flush()
    path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'lobby.mp3')
    with open(path, 'wb') as f: f.write(data)
    print(f'loop {N / SR:.4f} s, {len(data) // 1024} KB, seam step {np.abs(mix[0] - mix[-1]).max():.4f}, typical step {np.abs(np.diff(mix, axis=0)).mean():.4f}, loudness {np.sqrt((mix ** 2).mean()):.3f}')
