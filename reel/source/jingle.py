# Synthesises a short, warm, upbeat backing track (no samples, no licences needed).
import json, sys, wave
import numpy as np

SR = 44100
t = json.load(open(sys.argv[1]))
DUR = t['total'] + 0.2
BPM = 104
beat = 60 / BPM
bar = beat * 4
N = int(DUR * SR)
mix = np.zeros((N, 2))
rng = np.random.default_rng(7)

def add(sig, start, gain=1.0, pan=0.0):
    i = int(start * SR)
    if i >= N: return
    sig = sig[: N - i] * gain
    mix[i:i + len(sig), 0] += sig * (1 - max(0, pan))
    mix[i:i + len(sig), 1] += sig * (1 + min(0, pan))

def hz(m): return 440 * 2 ** ((m - 69) / 12)

def pluck(m, dur=0.9, bright=0.5):
    f = hz(m); p = int(SR / f); n = int(dur * SR)
    buf = rng.uniform(-1, 1, p)
    buf = np.convolve(buf, [bright, 1 - bright], 'same')
    out = np.empty(n)
    for i in range(n):
        out[i] = buf[i % p]
        buf[i % p] = 0.497 * (buf[i % p] + buf[(i + 1) % p])
    return out * np.exp(-np.arange(n) / (SR * dur * 0.6))

def pad(ms, dur):
    n = int(dur * SR); x = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * hz(m) * x) + 0.3 * np.sin(2 * np.pi * hz(m) * 2.003 * x) for m in ms)
    env = np.minimum(1, x / 0.4) * np.minimum(1, (dur - x) / 0.5)
    return s * env / len(ms)

def bass(m, dur):
    n = int(dur * SR); x = np.arange(n) / SR
    return np.sin(2 * np.pi * hz(m) * x) * np.exp(-x * 3) * np.minimum(1, x / 0.01)

def kick():
    n = int(0.35 * SR); x = np.arange(n) / SR
    f = 50 + 90 * np.exp(-x * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 9)

def noise(dur, decay, hp=True):
    n = int(dur * SR); s = rng.uniform(-1, 1, n)
    if hp: s = np.diff(s, prepend=0)
    return s * np.exp(-np.arange(n) / SR * decay)

def tick():
    n = int(0.08 * SR); x = np.arange(n) / SR
    return (np.sin(2 * np.pi * 1800 * x) + 0.5 * np.sin(2 * np.pi * 2700 * x)) * np.exp(-x * 60)

# C - G - Am - F, in a bright register
CHORDS = [(48, [60, 64, 67, 72]), (43, [59, 62, 67, 71]), (45, [60, 64, 69, 72]), (41, [60, 65, 69, 72])]
ARP = [0, 1, 2, 3, 2, 1, 2, 3]
end = t['total'] - 1.2  # last chord rings out
b = 0
while b * bar < end:
    root, notes = CHORDS[b % 4]
    s0 = b * bar
    add(pad(notes, bar + 0.3), s0, 0.07)
    for k in range(8):
        st = s0 + k * beat / 2
        if st < end: add(pluck(notes[ARP[k]] + 12 * (k % 4 == 3), 0.7, 0.4), st, 0.22, pan=(-0.3 if k % 2 else 0.3))
    if b >= 1:  # groove comes in after the intro bar
        for k in range(4):
            st = s0 + k * beat
            if st >= end: break
            add(bass(root, beat * 0.9), st, 0.35)
            if k in (0, 2): add(kick(), st, 0.55)
            if k in (1, 3): add(noise(0.18, 22, hp=False), st, 0.05)
            for h in range(4):
                add(noise(0.04, 120), st + h * beat / 4, 0.012 if h % 2 else 0.007, pan=0.4)
    b += 1
# final chord
add(pad([60, 64, 67, 72, 76], 2.0), end, 0.12)
for m in [48, 60, 64, 67, 72, 76]: add(pluck(m, 1.8, 0.3), end, 0.2)
add(kick(), end, 0.5)

for tp in t['taps']: add(tick(), tp + 0.2, 0.12)

# fade in/out, gentle soft-clip, normalise
x = np.arange(N) / SR
mix *= np.minimum(1, x / 0.3)[:, None] * np.minimum(1, (DUR - x) / 0.8)[:, None]
mix = np.tanh(mix * 1.3)
mix /= np.abs(mix).max() / 0.85
data = (mix * 32767).astype('<i2')
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(data.tobytes())
print('wrote', DUR, 's')
