"""Render public/audio/christmas-hearth.mp3.

Original arrangement of three public-domain carols, synthesized in this repo:

  Silent Night — Franz Xaver Gruber, 1818 (Open Hymnal / Concordia setting,
  transposed from B-flat to C)
  We Wish You a Merry Christmas — English traditional
  Deck the Halls — Welsh traditional (Nos Galan)

The melodies are public domain. This recording is an original performance
(music box, soft Rhodes, warm pad) made for Internet Grails.
"""

from __future__ import annotations

import subprocess
import wave
from pathlib import Path

import numpy as np

SR = 44100
FADE_N = int(3.15 * SR)
FADE_S = FADE_N / SR
RNG = np.random.default_rng(1818)

SEMI = {
    'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5,
    'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11,
}

# Rhodes voicings sit in the middle; the pad uses the same notes an octave down.
RHODES = {
    'C': ['E4', 'G4', 'C5'],
    'Am': ['C4', 'E4', 'A4'],
    'F': ['A3', 'C4', 'F4'],
    'G': ['B3', 'D4', 'G4'],
    'G7': ['B3', 'D4', 'F4'],
    'Dm': ['F4', 'A4', 'D5'],
}
PAD = {
    'C': ['C3', 'E3', 'G3'],
    'Am': ['A2', 'C3', 'E3'],
    'F': ['F2', 'A2', 'C3'],
    'G': ['G2', 'B2', 'D3'],
    'G7': ['G2', 'B2', 'D3', 'F3'],
    'Dm': ['D3', 'F3', 'A3'],
}
BASS = {'C': 'C2', 'Am': 'A2', 'F': 'F2', 'G': 'G2', 'G7': 'G2', 'Dm': 'D2'}


def freq(name: str) -> float:
    return 440.0 * 2 ** (((int(name[-1]) + 1) * 12 + SEMI[name[:-1]] - 69) / 12)


def env_edges(n: int, attack: float, release: float) -> np.ndarray:
    env = np.ones(n)
    a = min(n // 4, max(1, int(attack * SR)))
    r = min(n // 3, max(1, int(release * SR)))
    env[:a] = np.linspace(0, 1, a)
    env[-r:] *= np.linspace(1, 0, r)
    return env


def music_box(f: float, dur: float, vel: float, bright: bool) -> np.ndarray:
    n = max(1, int(dur * SR))
    t = np.arange(n) / SR
    partials = (
        ((1.0, 1.0, 1.45), (2.002, 0.42, 2.2), (3.008, 0.18, 3.0), (4.03, 0.08, 3.8), (5.2, 0.035, 4.6))
        if bright
        else ((1.0, 1.0, 1.7), (2.0, 0.28, 2.5), (3.01, 0.08, 3.4))
    )
    y = np.zeros(n)
    for ratio, amp, decay in partials:
        y += amp * np.sin(2 * np.pi * f * ratio * t + RNG.uniform(0, 0.4)) * np.exp(-t * decay)
    hammer_n = min(n, int(0.01 * SR))
    hammer = RNG.normal(0, 1, hammer_n) * np.linspace(1, 0, hammer_n) ** 2
    y[:hammer_n] += hammer * (0.03 if bright else 0.015)
    y *= env_edges(n, 0.006, 0.035)
    return y * vel


def rhodes(f: float, dur: float, vel: float) -> np.ndarray:
    n = max(1, int(dur * SR))
    t = np.arange(n) / SR
    f *= 1 + RNG.uniform(-0.0012, 0.0012)
    mod = (1.35 + vel) * np.exp(-t * 3.4)
    y = np.sin(2 * np.pi * f * t + np.sin(2 * np.pi * f * t) * mod)
    y += 0.22 * np.sin(2 * np.pi * f * 2 * t + 0.4) * np.exp(-t * 2.7)
    y *= np.exp(-t * 1.05)
    y *= env_edges(n, 0.012, 0.05)
    return np.tanh(y * 1.35) * vel * 0.62


def pad_tone(f: float, dur: float, vel: float) -> np.ndarray:
    n = max(1, int(dur * SR))
    t = np.arange(n) / SR
    phase = RNG.uniform(0, 2 * np.pi)
    y = np.sin(2 * np.pi * f * t + phase)
    y += 0.45 * np.sin(2 * np.pi * f * 1.004 * t + phase)
    y += 0.18 * np.sin(2 * np.pi * f * 2 * t + phase * 0.5)
    y *= env_edges(n, 0.32, 0.45)
    return y * vel


def bass_tone(f: float, dur: float, vel: float) -> np.ndarray:
    n = max(1, int(dur * SR))
    t = np.arange(n) / SR
    y = np.sin(2 * np.pi * f * t)
    y += 0.35 * np.sin(2 * np.pi * f * 2 * t)
    y *= np.exp(-t * 0.85)
    y *= env_edges(n, 0.025, 0.08)
    return y * vel


class Score:
    def __init__(self) -> None:
        self.t = 0.0
        self.bpm = 72.0
        self.box: list[tuple[float, float, float, float, bool]] = []
        self.rhodes: list[tuple[float, float, float, float]] = []
        self.pad: list[tuple[float, float, float, float]] = []
        self.bass: list[tuple[float, float, float, float]] = []

    @property
    def spb(self) -> float:
        return 60.0 / self.bpm

    def rest(self, beats: float, chord: str | None = None) -> None:
        if chord:
            self._bed(self.t, beats * self.spb, chord, bass=False)
        self.t += beats * self.spb

    def _bed(self, t0: float, dur: float, chord: str, bass: bool) -> None:
        for i, name in enumerate(RHODES[chord]):
            self.rhodes.append((t0 + i * 0.04, dur * 0.92, freq(name), 0.30))
        for name in PAD[chord]:
            self.pad.append((t0, dur + 0.16, freq(name), 0.22))
        if bass:
            self.bass.append((t0, min(dur * 0.78, self.spb * 1.3), freq(BASS[chord]), 0.55))

    def bar(self, chord: str, notes: list[tuple[str, float]], beats: float, vel: float = 0.86) -> None:
        total = sum(b for _, b in notes)
        if abs(total - beats) > 1e-6:
            raise SystemExit(f'bar sums to {total}, expected {beats}: {notes}')
        t0 = self.t
        self._bed(t0, beats * self.spb, chord, bass=True)
        for name, nb in notes:
            dur_s = nb * self.spb
            if name != 'z':
                sound = max(0.28, dur_s * 2.15)
                nv = vel * (0.8 + 0.2 * min(nb, 1.4) / 1.4)
                if freq(name) > freq('F5'):
                    nv *= 0.78
                jitter = float(RNG.uniform(-0.007, 0.009))
                self.box.append((max(0.0, t0 + jitter), sound, freq(name), nv, True))
                self.box.append((max(0.0, t0 + jitter + 0.012), sound * 1.05, freq(name) / 2, nv * 0.22, False))
            t0 += dur_s
        self.t += beats * self.spb


def silent_night(score: Score) -> None:
    """Gruber, 3/4, from the Open Hymnal setting transposed B-flat → C."""
    score.bpm = 66
    q = 1.0
    phrase = [
        ('G4', 0.75), ('A4', 0.25), ('G4', 0.5), ('E4', 1.5),
    ]
    score.bar('C', phrase, 3)
    score.bar('C', phrase, 3)
    score.bar('G', [('D5', 1), ('D5', 0.5), ('B4', 1.5)], 3)
    score.bar('C', [('C5', 1), ('C5', 0.5), ('G4', 1.5)], 3)
    round_yon = [('A4', 1), ('A4', 0.5), ('C5', 0.75), ('B4', 0.25), ('A4', 0.5)]
    score.bar('F', round_yon, 3)
    score.bar('C', phrase, 3)
    score.bar('F', round_yon, 3)
    score.bar('C', phrase, 3)
    score.bar('G', [('D5', 1), ('D5', 0.5), ('F5', 0.75), ('D5', 0.25), ('B4', 0.5)], 3)
    score.bar('C', [('C5', 1.5), ('E5', 1.5)], 3)
    score.bar('G7', [('C5', 0.5), ('G4', 0.5), ('E4', 0.5), ('G4', 0.75), ('F4', 0.25), ('D4', 0.5)], 3)
    score.bar('C', [('C4', 3)], 3, vel=0.8)
    score.rest(1.5, 'C')
    del q


def we_wish(score: Score) -> None:
    """English traditional, transposed from the usual G major up to C."""
    score.bpm = 100
    score.bar('G', [('G4', 1)], 1, vel=0.7)  # pickup "We"
    melody = [
        ('C', [('C5', 1), ('C5', 0.5), ('D5', 0.5), ('C5', 0.5), ('B4', 0.5)]),
        ('Am', [('A4', 1), ('A4', 1), ('A4', 1)]),
        ('Dm', [('D5', 1), ('D5', 0.5), ('E5', 0.5), ('D5', 0.5), ('C5', 0.5)]),
        ('G', [('B4', 1), ('G4', 1), ('G4', 1)]),
        ('C', [('E5', 1), ('E5', 0.5), ('F5', 0.5), ('E5', 0.5), ('D5', 0.5)]),
        ('F', [('C5', 1), ('A4', 1), ('G4', 0.5), ('G4', 0.5)]),
        ('G', [('A4', 1), ('D5', 1), ('B4', 1)]),
        ('C', [('C5', 3)]),
        ('C', [('C5', 1), ('C5', 1), ('C5', 1)]),
        ('G', [('B4', 2), ('B4', 1)]),
        ('Am', [('C5', 1), ('B4', 1), ('A4', 1)]),
        ('G', [('G4', 2), ('D5', 1)]),
        ('C', [('E5', 1), ('D5', 1), ('C5', 0.5), ('C5', 0.5)]),
        ('G', [('G5', 1), ('G4', 1), ('G4', 0.5), ('G4', 0.5)]),
        ('G', [('A4', 1), ('D5', 1), ('B4', 1)]),
        ('C', [('C5', 3)]),
    ]
    for chord, notes in melody:
        score.bar(chord, notes, 3)
    score.rest(1.35, 'C')


def deck_the_halls(score: Score) -> None:
    """Nos Galan, the familiar major-key carol, in C."""
    score.bpm = 104
    score.bar('G', [('G4', 1)], 1, vel=0.72)
    line = [
        ('C', [('C5', 1), ('C5', 1), ('B4', 1), ('A4', 1)]),
        ('C', [('G4', 1), ('E4', 1), ('G4', 1), ('C5', 1)]),
        ('F', [('A4', 1), ('A4', 1), ('G4', 1), ('F4', 1)]),
        ('C', [('E4', 2), ('D4', 2)]),
    ]
    fa_la = [
        ('C', [('C5', 1), ('C5', 1), ('C5', 2)]),
        ('G', [('B4', 1), ('A4', 1), ('G4', 2)]),
        ('F', [('A4', 1), ('B4', 1), ('C5', 1), ('D5', 1)]),
        ('C', [('E5', 4)]),
    ]
    second_end = [
        ('C', [('C5', 1), ('C5', 1), ('B4', 1), ('A4', 1)]),
        ('C', [('G4', 1), ('E4', 1), ('G4', 1), ('C5', 1)]),
        ('F', [('A4', 1), ('A4', 1), ('G4', 1), ('F4', 1)]),
        ('C', [('E4', 2), ('D4', 1), ('C4', 1)]),
        ('C', [('E4', 1), ('G4', 1), ('C5', 1), ('E4', 1)]),
        ('G', [('D5', 1), ('C5', 1), ('B4', 1), ('A4', 1)]),
        ('G7', [('G4', 1), ('A4', 1), ('G4', 1), ('F4', 1)]),
        ('C', [('E4', 1), ('D4', 1), ('C4', 2)]),
    ]
    for chord, notes in line + fa_la + second_end:
        score.bar(chord, notes, 4)


def render_stem(notes: list[tuple], kind: str, n: int) -> np.ndarray:
    buf = np.zeros(n)
    for item in notes:
        start, dur, f, vel = item[0], item[1], item[2], item[3]
        bright = item[4] if kind == 'box' else True
        if kind == 'box':
            wave_ = music_box(f, dur, vel, bright)
        elif kind == 'rhodes':
            wave_ = rhodes(f, dur, vel)
        elif kind == 'pad':
            wave_ = pad_tone(f, dur, vel)
        else:
            wave_ = bass_tone(f, dur, vel)
        i = int(round(start * SR))
        if i >= n:
            continue
        if i < 0:
            wave_ = wave_[-i:]
            i = 0
        m = min(len(wave_), n - i)
        buf[i : i + m] += wave_[:m]
    return buf


def pan(mono: np.ndarray, amount: float) -> np.ndarray:
    angle = (amount + 1) * np.pi / 4
    return np.stack([mono * np.cos(angle), mono * np.sin(angle)], axis=1)


def loop_crossfade(audio: np.ndarray) -> np.ndarray:
    """Drop the outro and lay it over the intro. Endpoints stay adjacent samples."""
    fade = FADE_N
    out = audio[:-fade].copy()
    w = np.linspace(0, np.pi / 2, fade)
    intro = np.sin(w) ** 2
    outro = np.cos(w) ** 2
    out[:fade] = audio[:fade] * intro[:, None] + audio[-fade:] * outro[:, None]
    return out


def circular_filter(x: np.ndarray, hp: float | None, lp: float | None, order: int = 2) -> np.ndarray:
    spec = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(len(x), 1 / SR)
    H = np.ones_like(freqs)
    if lp:
        H *= 1 / np.sqrt(1 + (freqs / lp) ** (2 * order))
    if hp:
        H *= 1 / np.sqrt(1 + (hp / np.maximum(freqs, 1e-3)) ** (2 * order))
        H[0] = 0
    return np.fft.irfft(spec * H, len(x))


def make_ir() -> np.ndarray:
    n = int(1.7 * SR)
    t = np.arange(n) / SR
    ir = RNG.normal(0, 1, n) * np.exp(-t * 3.3)
    for ms, amp in ((8, 0.5), (13, 0.36), (21, 0.26), (34, 0.16), (55, 0.1)):
        ir[int(ms * SR / 1000)] += amp
    ir = circular_filter(np.pad(ir, (0, SR)), lp=4200, hp=120)[:n]
    ir[0] = 0
    ir /= np.max(np.abs(ir)) + 1e-9
    return ir


def circular_convolve(x: np.ndarray, ir: np.ndarray) -> np.ndarray:
    n = len(x)
    return np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(ir, n), n)


def main() -> None:
    score = Score()
    score._bed(0, FADE_S + 0.2, 'C', bass=True)
    score.t = FADE_S
    silent_night(score)
    we_wish(score)
    deck_the_halls(score)
    # Outro continues the final C, then the crossfade folds it into the intro.
    score._bed(score.t - 0.4, FADE_S + 0.4, 'C', bass=False)
    score.t += FADE_S

    n = int(round(score.t * SR))
    box = render_stem(score.box, 'box', n)
    rh = render_stem(score.rhodes, 'rhodes', n)
    pad = render_stem(score.pad, 'pad', n)
    bass = render_stem(score.bass, 'bass', n)
    box = circular_filter(box, hp=180, lp=3800, order=2)
    rh = circular_filter(rh, hp=90, lp=2400)
    pad = circular_filter(pad, hp=70, lp=880)
    bass = circular_filter(bass, hp=40, lp=200)

    dry = pan(box, 0.22) + pan(rh, -0.32) + pan(pad, 0.0) + pan(bass, 0.0)
    peaked = np.max(np.abs(dry))
    print(f'dry peak {peaked:.3f}  length {n / SR:.1f}s  notes {len(score.box)}')
    looped = loop_crossfade(dry)

    ir = make_ir()
    wet = np.stack([circular_convolve(looped[:, 0], ir), circular_convolve(looped[:, 1], ir[::-1])], axis=1)
    mix = looped * 0.8 + wet * 0.34
    mix = np.stack(
        [circular_filter(mix[:, 0], hp=48, lp=9200), circular_filter(mix[:, 1], hp=48, lp=9200)],
        axis=1,
    )
    mix -= mix.mean(axis=0)
    rms = float(np.sqrt(np.mean(mix**2)))
    mix *= 0.12 / max(rms, 1e-6)
    peak = float(np.max(np.abs(mix)))
    if peak > 0.95:
        mix *= 0.95 / peak
    step = np.abs(np.diff(mix[:, 0]))
    boundary = float(np.max(np.abs(mix[0] - mix[-1])))
    print(
        f'loop {len(mix) / SR:.1f}s  rms {np.sqrt(np.mean(mix**2)):.4f}  '
        f'peak {np.max(np.abs(mix)):.3f}  boundary {boundary:.5f}  '
        f'median step {np.median(step):.5f}'
    )
    if boundary > max(0.02, float(np.percentile(step, 99.9)) * 8):
        raise SystemExit(f'loop boundary is audible: {boundary}')

    root = Path(__file__).resolve().parents[1]
    wav_path = Path('/tmp/christmas-hearth.wav')
    mp3_path = root / 'public' / 'audio' / 'christmas-hearth.mp3'
    pcm = np.clip(mix, -1, 1)
    interleaved = (pcm * 32767).astype(np.int16).reshape(-1)
    with wave.open(str(wav_path), 'wb') as handle:
        handle.setnchannels(2)
        handle.setsampwidth(2)
        handle.setframerate(SR)
        handle.writeframes(interleaved.tobytes())
    subprocess.run(
        [
            'ffmpeg', '-y', '-i', str(wav_path),
            '-codec:a', 'libmp3lame', '-q:a', '3',
            '-metadata', 'title=Christmas Hearth',
            '-metadata', 'artist=Internet Grails',
            '-metadata',
            'comment=Original arrangement of public-domain carols: Silent Night (Gruber, 1818), We Wish You a Merry Christmas (traditional), Deck the Halls (traditional).',
            str(mp3_path),
        ],
        check=True,
        capture_output=True,
    )
    print(f'wrote {mp3_path} ({mp3_path.stat().st_size} bytes)')


if __name__ == '__main__':
    main()
