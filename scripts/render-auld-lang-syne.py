"""Render public/audio/auld-lang-syne.mp3.

Original 8-bit arrangement of Auld Lang Syne for Internet Grails.

The melody is the traditional Scottish tune (public domain; printed by 1799).
Robert Burns wrote the words in 1788; they are also public domain. This
recording is an original chiptune performance synthesized in this repo
(square lead, pulse harmony, triangle bass, noise drums) and dedicated to
the public domain under CC0 1.0.
"""

from __future__ import annotations

import subprocess
import wave
from pathlib import Path

import numpy as np

SR = 22050
BPM = 96.0
SPB = 60.0 / BPM
RNG = np.random.default_rng(1788)

SEMI = {
    'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5,
    'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11,
}

# Traditional melody in C major, 4/4, with the usual one-beat pickup.
# Rhythm is the familiar dotted-quarter / eighth pattern.
# Each entry is (note or rest 'z', beats).
MELODY: list[tuple[str, float]] = [
    ('G4', 1),
    ('C5', 1.5), ('C5', 0.5), ('C5', 1), ('E5', 1),
    ('D5', 1.5), ('C5', 0.5), ('D5', 1), ('E5', 1),
    ('C5', 1.5), ('C5', 0.5), ('E5', 1), ('G5', 1),
    ('A5', 3), ('G5', 1),
    ('G5', 1.5), ('E5', 0.5), ('E5', 1), ('C5', 1),
    ('D5', 1.5), ('C5', 0.5), ('D5', 1), ('E5', 0.5), ('D5', 0.5),
    ('C5', 1.5), ('A4', 0.5), ('A4', 1), ('G4', 1),
    ('C5', 3), ('G4', 1),
    # Chorus: "For auld lang syne"
    ('G5', 1.5), ('E5', 0.5), ('E5', 1), ('C5', 1),
    ('D5', 1.5), ('C5', 0.5), ('D5', 1), ('A5', 1),
    ('G5', 1.5), ('E5', 0.5), ('E5', 1), ('G5', 1),
    ('A5', 3), ('G5', 1),
    ('G5', 1.5), ('E5', 0.5), ('E5', 1), ('C5', 1),
    ('D5', 1.5), ('C5', 0.5), ('D5', 1), ('E5', 0.5), ('D5', 0.5),
    ('C5', 1.5), ('A4', 0.5), ('A4', 1), ('G4', 1),
    ('C5', 4),
]

# One chord per bar after the pickup. Bass roots follow the same bars.
CHORDS = [
    'C', 'G', 'C', 'F',
    'C', 'G', 'F', 'C',
    'C', 'G', 'C', 'F',
    'C', 'G', 'F', 'C',
]
BASS = {'C': 'C3', 'G': 'G2', 'F': 'F2', 'Am': 'A2'}
HARMONY = {
    'C': 'E4',
    'G': 'D4',
    'F': 'C4',
    'Am': 'E4',
}


def freq(name: str) -> float:
    return 440.0 * 2 ** (((int(name[-1]) + 1) * 12 + SEMI[name[:-1]] - 69) / 12)


def square(f: float, n: int, duty: float = 0.5) -> np.ndarray:
    t = np.arange(n) / SR
    phase = (t * f) % 1.0
    return np.where(phase < duty, 1.0, -1.0)


def triangle(f: float, n: int) -> np.ndarray:
    t = np.arange(n) / SR
    phase = (t * f) % 1.0
    return 2.0 * np.abs(2.0 * phase - 1.0) - 1.0


def env(n: int, attack: float, release: float) -> np.ndarray:
    e = np.ones(n)
    a = min(n // 3, max(1, int(attack * SR)))
    r = min(n // 2, max(1, int(release * SR)))
    e[:a] = np.linspace(0, 1, a)
    e[-r:] *= np.linspace(1, 0, r)
    return e


def place(buf: np.ndarray, start: int, wave_: np.ndarray) -> None:
    if start >= len(buf) or start + len(wave_) <= 0:
        return
    if start < 0:
        wave_ = wave_[-start:]
        start = 0
    m = min(len(wave_), len(buf) - start)
    buf[start : start + m] += wave_[:m]


def render() -> np.ndarray:
    beats = sum(b for _, b in MELODY)
    # Two passes plus a short rest so the loop join sits in silence.
    total_beats = beats * 2 + 2
    n = int(round(total_beats * SPB * SR))
    lead = np.zeros(n)
    harm = np.zeros(n)
    bass = np.zeros(n)
    drums = np.zeros(n)

    def paint(offset_beats: float) -> None:
        t = offset_beats
        bar_t = offset_beats + 1  # after pickup
        chord_i = 0
        for name, dur in MELODY:
            start = int(round(t * SPB * SR))
            samples = max(1, int(round(dur * SPB * SR)))
            if name != 'z':
                tone = square(freq(name), samples, 0.25) * env(samples, 0.004, 0.03)
                place(lead, start, tone * 0.22)
            t += dur
        # Harmony, bass, and a simple kick/hat on each bar of this pass.
        pickup = int(round(offset_beats * SPB * SR))
        hat_n = int(0.04 * SR)
        hat = RNG.uniform(-1, 1, hat_n) * np.linspace(1, 0, hat_n)
        place(drums, pickup, hat * 0.05)
        for i, chord in enumerate(CHORDS):
            bar_start_beats = bar_t + i * 4
            bar_start = int(round(bar_start_beats * SPB * SR))
            bar_n = int(round(4 * SPB * SR))
            h = square(freq(HARMONY[chord]), bar_n, 0.125) * env(bar_n, 0.01, 0.08)
            place(harm, bar_start, h * 0.07)
            # Bass walks quarter notes.
            for q in range(4):
                qn = int(round(SPB * SR))
                root = freq(BASS[chord]) * (1.5 if q == 2 else 1.0)
                b = triangle(root, qn) * env(qn, 0.006, 0.05)
                place(bass, bar_start + q * qn, b * 0.16)
                kick_n = int(0.09 * SR)
                kt = np.arange(kick_n) / SR
                kick = np.sin(2 * np.pi * (90 - 50 * kt / 0.09) * kt) * np.linspace(1, 0, kick_n)
                if q in (0, 2):
                    place(drums, bar_start + q * qn, kick * 0.18)
                hat = RNG.uniform(-1, 1, hat_n) * np.linspace(1, 0, hat_n)
                place(drums, bar_start + q * qn, hat * 0.045)
            chord_i += 1
        del chord_i

    paint(0)
    paint(beats)

    mix = lead + harm + bass + drums
    # Soft clip, then a short fade at the silent tail so the loop is clean.
    mix = np.tanh(mix * 1.15)
    fade = int(0.04 * SR)
    mix[:fade] *= np.linspace(0, 1, fade)
    mix[-fade:] *= np.linspace(1, 0, fade)
    peak = float(np.max(np.abs(mix)))
    if peak > 0:
        mix *= 0.86 / peak
    return mix


def main() -> None:
    mix = render()
    root = Path(__file__).resolve().parents[1]
    wav_path = Path('/tmp/auld-lang-syne.wav')
    mp3_path = root / 'public' / 'audio' / 'auld-lang-syne.mp3'
    pcm = np.clip(mix, -1, 1)
    interleaved = (pcm * 32767).astype(np.int16)
    with wave.open(str(wav_path), 'wb') as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(SR)
        handle.writeframes(interleaved.tobytes())
    subprocess.run(
        [
            'ffmpeg', '-y', '-i', str(wav_path),
            '-codec:a', 'libmp3lame', '-b:a', '64k', '-ac', '1',
            '-metadata', 'title=Auld Lang Syne',
            '-metadata', 'artist=Internet Grails',
            '-metadata',
            'comment=Original chiptune arrangement of the traditional public-domain melody. Recording dedicated CC0 1.0.',
            '-metadata', 'license=CC0-1.0',
            str(mp3_path),
        ],
        check=True,
        capture_output=True,
    )
    print(f'wrote {mp3_path} ({mp3_path.stat().st_size} bytes, {len(mix) / SR:.1f}s)')


if __name__ == '__main__':
    main()
