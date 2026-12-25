"""Record any of Etchy's lines that don't have a clip yet, and remove clips no longer used.

    pip install "sherpa-onnx<1.13" numpy pyworld lameenc "setuptools<80"
    python tools/record.py <folder of kokoro-multi-lang-v1_0>

The voice model: https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models
"""
import json, os, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np, lameenc
from etchy_voice import load, speak

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = f'{ROOT}/public/voice'
STYLE = 'squeaky'  # see STYLES in etchy_voice.py; to change it, delete public/voice and record again
tts = None

def start(model):
    global tts
    tts = load(model)

def record(item):
    clip, text = item
    y, sr = speak(tts, text.replace('Etchy', 'Etchee'), STYLE)
    e = lameenc.Encoder()
    e.set_bit_rate(56); e.set_in_sample_rate(sr); e.set_channels(1); e.set_quality(2); e.silence()
    data = e.encode((y * 32767).astype(np.int16).tobytes()) + e.flush()
    with open(f'{OUT}/{clip}.mp3', 'wb') as f: f.write(data)

if __name__ == '__main__':
    js = "import('./server/narrator.js').then(m => console.log(JSON.stringify(m.recordings())))"
    want = json.loads(subprocess.check_output(['node', '-e', js], cwd=ROOT))
    os.makedirs(OUT, exist_ok=True)
    have = {f[:-4] for f in os.listdir(OUT)}
    for clip in have - set(want): os.remove(f'{OUT}/{clip}.mp3')
    todo = [(c, t) for c, t in want.items() if c not in have]
    print(len(todo), 'to record')
    with ProcessPoolExecutor(os.cpu_count(), initializer=start, initargs=(sys.argv[1],)) as pool:
        list(pool.map(record, todo, chunksize=4))
    print('done')
