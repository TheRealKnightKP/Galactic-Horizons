# Generates assets/sounds/shoot_pulse.wav, the player's energy-gun shot (replaces the old "pew" shoot_laser.wav).
# A short, dry "chunk": low body thump + a bright crack + a quiet inharmonic metal ring. No pitch-sweep zap.
# Re-run to retune:  python3 tools/make_pulse.py
import numpy as np, wave, sys
SR = 44100; N = int(SR * 0.16); t = np.arange(N) / SR
rng = np.random.default_rng(7)
def env(tau, delay=0.0):
    e = np.exp(-np.maximum(0, t - delay) / tau); e[t < delay] = 0; return e
def lp(x, fc):                                   # one-pole low-pass
    a = np.exp(-2 * np.pi * fc / SR); y = np.zeros_like(x); s = 0.0
    for i, v in enumerate(x): s = (1 - a) * v + a * s; y[i] = s
    return y
# body: sine that falls only a little (150 -> 95 Hz), with a touch of 2nd harmonic for weight
f = 95 + 55 * np.exp(-t / 0.018); ph = 2 * np.pi * np.cumsum(f) / SR
body = (np.sin(ph) + 0.35 * np.sin(2 * ph)) * env(0.035)
# crack: band-limited noise, very short
n = rng.standard_normal(N); crack = (n - lp(n, 1800)) ; crack = lp(crack, 7000) * env(0.006)
# ring: three inharmonic partials, quiet and quick
ring = sum(a * np.sin(2 * np.pi * fq * t) for fq, a in ((1180, 1.0), (1763, 0.6), (2411, 0.4))) * env(0.022) * 0.16
# tail: dark noise puff
tail = lp(rng.standard_normal(N), 900) * env(0.04, 0.004) * 0.35
x = body * 0.8 + crack * 1.0 + ring * 1.4 + tail
x[:int(SR * 0.0008)] *= np.linspace(0, 1, int(SR * 0.0008))          # 0.8 ms in, no click
x[-int(SR * 0.012):] *= np.linspace(1, 0, int(SR * 0.012))            # 12 ms out
x = x / np.max(np.abs(x)) * 0.72                                       # about -3 dBFS
out = sys.argv[1] if len(sys.argv) > 1 else "assets/sounds/shoot_pulse.wav"
with wave.open(out, "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes())
print(out, len(x) / SR, "s", "peak", round(float(np.max(np.abs(x))), 3), "rms", round(float(np.sqrt(np.mean(x ** 2))), 3))
