"""Etchy's voice: a Kokoro speaker, made goofy by exaggerating the melody, wobbling it, and shrinking the head."""
import io, re, sys, wave
import numpy as np, pyworld, sherpa_onnx

STYLES = {  # speaker, talking speed, pitch, melody exaggeration, head size (above 1 = smaller), wobble depth, wobbles per second
    'squeaky': (18, .95, 1.45, 1.7, 1.18, .035, 6.5),
    'dopey':   (19, .88, 1.05, 2.0, .88, .05, 4.5),
    'wobbly':  (25, .92, 1.25, 2.0, 1.10, .07, 5.5),
}

def load(model_dir, threads=1):
    d = model_dir
    k = sherpa_onnx.OfflineTtsKokoroModelConfig(model=f'{d}/model.onnx', voices=f'{d}/voices.bin', tokens=f'{d}/tokens.txt',
        data_dir=f'{d}/espeak-ng-data', lang='en-us')  # not a lexicon: that silently drops words it doesn't list
    return sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(kokoro=k, num_threads=threads)))

def speak(tts, text, style):
    sid, speed, pitch, melody, head, depth, rate = STYLES[style]
    if len(text) < 45: speed *= .78  # short clips are the punchlines: don't rush them
    a = tts.generate(text, sid=sid, speed=speed)
    x, sr = np.array(a.samples, dtype=np.float64), a.sample_rate
    f0, t = pyworld.harvest(x, sr, f0_floor=60, f0_ceil=500)
    sp, ap = pyworld.cheaptrick(x, f0, t, sr), pyworld.d4c(x, f0, t, sr)
    on = f0 > 0
    if on.any():
        mid = np.exp(np.log(f0[on]).mean())
        f0[on] = np.clip(mid * pitch * (f0[on] / mid) ** melody * (1 + depth * np.sin(2 * np.pi * rate * t[on])), 55, 750)
    bins = np.arange(sp.shape[1])
    warp = lambda m: np.stack([np.interp(bins / head, bins, row) for row in m])
    y = pyworld.synthesize(f0, np.ascontiguousarray(warp(sp)), np.ascontiguousarray(warp(ap)), sr)
    loud = np.where(np.abs(y) > .01 * np.abs(y).max())[0]           # trim silence
    y = y[max(0, loud[0] - sr // 50): loud[-1] + sr // 12]
    rms = np.sqrt((y ** 2).mean())
    return np.tanh(y * .16 / rms) * .92, sr                          # even loudness, soft limit
