#!/usr/bin/env python3
"""Musique de fond de secours, synthétisée localement (aucun téléchargement, aucun droit d'auteur tiers).

Fabrique une boucle douce et entraînante (~96 BPM) : nappes d'accords, basse, kick et charleston légers.
Le résultat est déterministe : mêmes paramètres, même fichier.

Usage (depuis le dossier de la vidéo) :
    python3 scripts/musique.py                      # 60 s -> assets/musique/fond.mp3
    python3 scripts/musique.py --duree 45 --bpm 100 --sortie assets/musique/fond.mp3

Pour une vraie musique, remplace assets/musique/fond.mp3 par une piste libre de droits
(voir README, section Musique). Le générateur la coupe et la fond à la bonne durée.
"""
import argparse
import os
import subprocess

import numpy as np
import soundfile as sf

SR = 44100


def note(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def enveloppe(n, attaque, relache):
    env = np.ones(n)
    a = max(1, int(attaque * SR))
    r = max(1, int(relache * SR))
    env[:a] = np.linspace(0, 1, a)
    env[-r:] *= np.linspace(1, 0, r)
    return env


def nappe(freqs, duree):
    n = int(duree * SR)
    t = np.arange(n) / SR
    s = np.zeros(n)
    for f in freqs:
        for detune in (-0.12, 0.0, 0.12):
            ff = f * 2 ** (detune / 12)
            s += np.sin(2 * np.pi * ff * t) + 0.25 * np.sin(2 * np.pi * 2 * ff * t)
    return s / (len(freqs) * 3) * enveloppe(n, 0.25, 0.4)


def kick(duree=0.35):
    n = int(duree * SR)
    t = np.arange(n) / SR
    f = 110 * np.exp(-t * 18) + 45
    phase = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(phase) * np.exp(-t * 9)


def charleston(duree=0.06, graine=0):
    n = int(duree * SR)
    rng = np.random.default_rng(graine)
    bruit = rng.standard_normal(n)
    bruit = np.diff(np.concatenate([[0], bruit]))  # passe-haut grossier
    return bruit * np.exp(-np.arange(n) / SR * 60) * 0.25


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--duree", type=float, default=60)
    p.add_argument("--bpm", type=float, default=96)
    p.add_argument("--sortie", default="assets/musique/fond.mp3")
    a = p.parse_args()

    temps = 60.0 / a.bpm
    mesure = temps * 4
    # Progression I - V - vi - IV en do majeur, voicings doux
    accords = [[60, 64, 67, 71], [55, 62, 67, 71], [57, 60, 64, 69], [53, 60, 65, 69]]
    basses = [36, 43, 45, 41]

    n_total = int(a.duree * SR)
    mix = np.zeros(n_total + SR)
    nb_mesures = int(np.ceil(a.duree / mesure))
    k = kick()
    for m in range(nb_mesures):
        debut = int(m * mesure * SR)
        idx = m % 4
        pad = nappe([note(x) for x in accords[idx]], mesure + 0.3) * 0.22
        mix[debut : debut + len(pad)] += pad[: len(mix) - debut]
        # basse sur les temps 1 et 3
        for b in (0, 2):
            d = debut + int(b * temps * SR)
            n = int(temps * 1.6 * SR)
            t = np.arange(n) / SR
            ligne = np.sin(2 * np.pi * note(basses[idx]) * t) * enveloppe(n, 0.01, 0.3) * 0.28
            mix[d : d + n] += ligne[: len(mix) - d]
        # rythme : kick sur 1 et 3, charleston sur les croches (à partir de la 2e mesure)
        if m >= 1:
            for b in (0, 2):
                d = debut + int(b * temps * SR)
                mix[d : d + len(k)] += (k * 0.45)[: len(mix) - d]
            for c in range(8):
                d = debut + int(c * temps / 2 * SR)
                h = charleston(graine=m * 8 + c) * (0.6 if c % 2 else 0.35)
                mix[d : d + len(h)] += h[: len(mix) - d]

    mix = mix[:n_total]
    mix *= enveloppe(n_total, 0.5, 1.5)
    mix /= np.max(np.abs(mix)) + 1e-9
    mix *= 0.8
    stereo = np.stack([mix, np.roll(mix, int(0.012 * SR))], axis=1)
    os.makedirs(os.path.dirname(a.sortie) or ".", exist_ok=True)
    if a.sortie.lower().endswith(".wav"):
        sf.write(a.sortie, stereo, SR)
    else:  # mp3 / m4a : encodage par ffmpeg (fichier 10 fois plus léger à versionner)
        tmp = a.sortie + ".tmp.wav"
        sf.write(tmp, stereo, SR)
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", tmp, "-b:a", "192k", a.sortie], check=True)
        os.remove(tmp)
    print(f"✓ Musique écrite : {a.sortie} ({a.duree:.0f} s, {a.bpm:.0f} BPM)")


if __name__ == "__main__":
    main()
