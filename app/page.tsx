'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import 'bootstrap/dist/css/bootstrap.min.css';
import './SruthiTanpuraStudio.css';

interface PitchOption {
  key: string;
  kattai: string;
  semi: number;
}

interface SwaraNote {
  swara: string;
  semi: number;
}

interface MelakartaRaga {
  num: number;
  name: string;
  swaras: SwaraNote[];
}

interface HeldVoiceHandle {
  freq: number;
  osc1: OscillatorNode;
  osc2: OscillatorNode;
  oscHarm: OscillatorNode;
  stop: () => void;
}

interface ActiveScaleVoice {
  stop: () => void;
}

const PITCHES: PitchOption[] = [
  { key: 'C',  kattai: '1',   semi: 0 },
  { key: 'C#', kattai: '1.5', semi: 1 },
  { key: 'D',  kattai: '2',   semi: 2 },
  { key: 'D#', kattai: '2.5', semi: 3 },
  { key: 'E',  kattai: '3',   semi: 4 },
  { key: 'F',  kattai: '4',   semi: 5 },
  { key: 'F#', kattai: '4.5', semi: 6 },
  { key: 'G',  kattai: '5',   semi: 7 },
  { key: 'G#', kattai: '5.5', semi: 8 },
  { key: 'A',  kattai: '6',   semi: 9 },
  { key: 'A#', kattai: '6.5', semi: 10 },
  { key: 'B',  kattai: '7',   semi: 11 },
];

// All 72 Melakarta Ragas (Index 0..71 corresponds to Melakarta #1..#72)
const MELAKARTA_NAMES: string[] = [
  'Kanakangi', 'Ratnangi', 'Ganamurti', 'Vanaspati', 'Manavati', 'Tanarupi',
  'Senavati', 'Hanumatodi', 'Dhenuka', 'Natakapriya', 'Kokilapriya', 'Rupavati',
  'Gayakapriya', 'Vakulabharanam', 'Mayamalavagowla', 'Chakravakam', 'Suryakantam', 'Hatakambari',
  'Jhankaradhwani', 'Natabhairavi', 'Keeravani', 'Kharaharapriya', 'Gourimanohari', 'Varunapriya',
  'Mararanjani', 'Charukesi', 'Sarasangi', 'Harikambhoji', 'Dheerasankarabharanam', 'Naganandini',
  'Yagapriya', 'Ragavardhini', 'Gangeyabhushani', 'Vagadheeswari', 'Shulini', 'Chalanata',
  'Salagam', 'Jalarnavam', 'Jhalavarali', 'Navaneetam', 'Pavani', 'Raghupriya',
  'Gavambhodi', 'Bhavapriya', 'Shubhapantuvarali', 'Shadvidamargini', 'Suvarnangi', 'Divyamani',
  'Dhavalambari', 'Namanarayani', 'Kamavardhini (Pantuvarali)', 'Ramapriya', 'Gamanashrama', 'Vishwambari',
  'Shamalangi', 'Shanmukhapriya', 'Simhendramadhyamam', 'Hemavati', 'Dharmavati', 'Neetimati',
  'Kantamani', 'Rishabhapriya', 'Latangi', 'Vachaspati', 'Mechakalyani', 'Chitrambari',
  'Sucharitra', 'Jyotiswarupini', 'Dhatuvardani', 'Nasikabhushani', 'Kosalam', 'Rasikapriya',
];

const RI_GA_COMBOS = [
  { rSemi: 1, gSemi: 2, rName: 'R1', gName: 'G1' },
  { rSemi: 1, gSemi: 3, rName: 'R1', gName: 'G2' },
  { rSemi: 1, gSemi: 4, rName: 'R1', gName: 'G3' },
  { rSemi: 2, gSemi: 3, rName: 'R2', gName: 'G2' },
  { rSemi: 2, gSemi: 4, rName: 'R2', gName: 'G3' },
  { rSemi: 3, gSemi: 4, rName: 'R3', gName: 'G3' },
];

const DA_NI_COMBOS = [
  { dSemi: 8,  nSemi: 9,  dName: 'D1', nName: 'N1' },
  { dSemi: 8,  nSemi: 10, dName: 'D1', nName: 'N2' },
  { dSemi: 8,  nSemi: 11, dName: 'D1', nName: 'N3' },
  { dSemi: 9,  nSemi: 10, dName: 'D2', nName: 'N2' },
  { dSemi: 9,  nSemi: 11, dName: 'D2', nName: 'N3' },
  { dSemi: 10, nSemi: 11, dName: 'D3', nName: 'N3' },
];

const MELAKARTA_RAGAS: MelakartaRaga[] = MELAKARTA_NAMES.map((name, idx) => {
  const num = idx + 1;
  const isPratiMa = idx >= 36;
  const localIdx = idx % 36;
  const chakraIdx = Math.floor(localIdx / 6);
  const variantIdx = localIdx % 6;

  const rg = RI_GA_COMBOS[chakraIdx];
  const dn = DA_NI_COMBOS[variantIdx];

  const swaras: SwaraNote[] = [
    { swara: 'Sa',       semi: 0 },
    { swara: rg.rName,   semi: rg.rSemi },
    { swara: rg.gName,   semi: rg.gSemi },
    { swara: isPratiMa ? 'M2' : 'M1', semi: isPratiMa ? 6 : 5 },
    { swara: 'Pa',       semi: 7 },
    { swara: dn.dName,   semi: dn.dSemi },
    { swara: dn.nName,   semi: dn.nSemi },
    { swara: "Sa'",      semi: 12 },
  ];

  return { num, name, swaras };
});

const SEMI_TO_DEFAULT_SWARA: Record<number, string> = {
  0:  'Sa',
  1:  'R1',
  2:  'R2',
  3:  'G2',
  4:  'G3',
  5:  'M1',
  6:  'M2',
  7:  'Pa',
  8:  'D1',
  9:  'D2',
  10: 'N2',
  11: 'N3',
  12: "Sa'",
  13: "R1'",
  14: "R2'",
  15: "G2'",
  16: "G3'",
  17: "M1'",
  18: "M2'",
  19: "Pa'",
};

const KEYBOARD_MAP: string[] = [
  'a', 'w', 's', 'e', 'd', 'f', 't', 'g', 'y', 'h', 'u', 'j',
  'k', 'o', 'l', 'p', ';', "'", '[', ']', ',',
];

const A4_REF_HZ = 440;

function makeReedBuzzCurve(drive = 8.5): Float32Array<ArrayBuffer> {
  const samples = 44100;
  const buffer = new ArrayBuffer(samples * Float32Array.BYTES_PER_ELEMENT);
  const curve = new Float32Array(buffer);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    const shaped = x >= 0
      ? Math.tanh(x * drive * 1.15)
      : Math.tanh(x * drive * 0.9);
    curve[i] = shaped / Math.tanh(drive * 1.15);
  }
  return curve;
}

export default function ConventionalShrutiBox() {
  const [pitchIdx, setPitchIdx] = useState<number>(8); // G# / 5.5 Kattai
  const [centsOffset, setCentsOffset] = useState<number>(0);

  const [volume, setVolume] = useState<number>(0.3);
  const [droneBalance, setDroneBalance] = useState<number>(0.85);
  const [swaraBalance, setSwaraBalance] = useState<number>(0.75);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [activeStep, setActiveStep] = useState<number | null>(null);

  const [selectedRagaIdx, setSelectedRagaIdx] = useState<number>(14); // #15 Mayamalavagowla
  const [includeTaraSthayi, setIncludeTaraSthayi] = useState<boolean>(false); // Off by default
  const [activeSwaraSemi, setActiveSwaraSemi] = useState<number | null>(null);
  const [heldSemis, setHeldSemis] = useState<number[]>([]);
  const [deerghamMultiplier, setDeerghamMultiplier] = useState<number>(2);
  const [isPlayingScale, setIsPlayingScale] = useState<boolean>(false);
  const [isMobile, setIsMobile] = useState<boolean>(false);

  const volumeRef = useRef<number>(volume);
  volumeRef.current = volume;

  const swaraBalanceRef = useRef<number>(swaraBalance);
  swaraBalanceRef.current = swaraBalance;

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const updateViewport = () => setIsMobile(mq.matches);
    updateViewport();
    mq.addEventListener('change', updateViewport);
    return () => mq.removeEventListener('change', updateViewport);
  }, []);

  const ctxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const droneGainRef = useRef<GainNode | null>(null);
  const swaraGainRef = useRef<GainNode | null>(null);
  const buzzBusRef = useRef<WaveShaperNode | null>(null);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scaleTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const activeScaleVoiceRef = useRef<ActiveScaleVoice | null>(null);
  const stepIndexRef = useRef<number>(0);
  const activeFlagRef = useRef<boolean>(false);
  const heldVoicesRef = useRef<Record<number, HeldVoiceHandle>>({});

  const saHz = useMemo(() => {
    const midi = 60 + PITCHES[pitchIdx].semi;
    const calibratedSemitone = midi - 69 + centsOffset / 100;
    return A4_REF_HZ * Math.pow(2, calibratedSemitone / 12);
  }, [pitchIdx, centsOffset]);

  const currentRaga = MELAKARTA_RAGAS[selectedRagaIdx];

  const arohanaAvarohanaText = useMemo(() => {
    const asc = currentRaga.swaras.map((s) => s.swara).join(' ');
    const desc = [...currentRaga.swaras]
      .reverse()
      .map((s) => s.swara)
      .join(' ');
    return { asc, desc };
  }, [currentRaga]);

  const activeSwaraInfo = useMemo(() => {
    const targetSemi =
      activeSwaraSemi !== null
        ? activeSwaraSemi
        : heldSemis.length > 0
        ? heldSemis[heldSemis.length - 1]
        : null;

    if (targetSemi === null) return null;

    const isTara = targetSemi > 12;
    const baseMatch = currentRaga.swaras.find((s) => s.semi === targetSemi % 12);
    const label = baseMatch
      ? isTara
        ? `${baseMatch.swara.replace("'", '')}'`
        : baseMatch.swara
      : SEMI_TO_DEFAULT_SWARA[targetSemi] ?? `S+${targetSemi}`;
    const freq = saHz * Math.pow(2, targetSemi / 12);

    return { label, freq };
  }, [activeSwaraSemi, heldSemis, currentRaga, saHz]);

  const scaleSequenceSemis = useMemo(() => {
    const baseSemis = currentRaga.swaras.map((s) => s.semi);
    if (!includeTaraSthayi) {
      const asc = baseSemis;
      const desc = [...baseSemis].reverse().slice(1);
      return [...asc, ...desc];
    }

    const taraSemis = currentRaga.swaras
      .filter((s) => s.semi > 0 && s.semi <= 7)
      .map((s) => s.semi + 12);

    const asc = [...baseSemis, ...taraSemis];
    const desc = [...asc].reverse().slice(1);
    return [...asc, ...desc];
  }, [currentRaga, includeTaraSthayi]);

  // Sequence: Sa (Low Root) -> Pa (Fifth) -> Sa' (Upper Oct)
  const patternSteps = useMemo(() => {
    return [
      { id: 0, buttonIdx: 0, label: 'Sa',  sub: 'Low Root',  freq: saHz * 0.5, intervalMs: 1100 },
      { id: 1, buttonIdx: 1, label: 'Pa',  sub: 'Fifth',     freq: saHz * 1.5, intervalMs: 1100 },
      { id: 2, buttonIdx: 2, label: "Sa'", sub: 'Upper Oct', freq: saHz * 2.0, intervalMs: 1200 },
    ];
  }, [saHz]);

  const stringButtons = useMemo(() => {
    return [
      { id: 0, label: 'Sa',  sub: 'Low Root',  freq: saHz * 0.5 },
      { id: 1, label: 'Pa',  sub: 'Fifth',     freq: saHz * 1.5 },
      { id: 2, label: "Sa'", sub: 'Upper Oct', freq: saHz * 2.0 },
    ];
  }, [saHz]);

  const patternRef = useRef(patternSteps);
  patternRef.current = patternSteps;

  const ensureEngine = useCallback((): AudioContext => {
    if (ctxRef.current) return ctxRef.current;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();

    const shaper = ctx.createWaveShaper();
    shaper.curve = makeReedBuzzCurve(8.5);
    shaper.oversample = '4x';

    const droneBus = ctx.createGain();
    droneBus.gain.value = droneBalance;

    const swaraBus = ctx.createGain();
    swaraBus.gain.value = swaraBalance;

    const reedFormant = ctx.createBiquadFilter();
    reedFormant.type = 'bandpass';
    reedFormant.frequency.value = 1150;
    reedFormant.Q.value = 1.15;

    const formantGain = ctx.createGain();
    formantGain.gain.value = 0.45;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 2400;
    lowpass.Q.value = 1.1;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 12;
    compressor.ratio.value = 5;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0;

    droneBus.connect(shaper);
    swaraBus.connect(shaper);

    shaper.connect(lowpass);
    shaper.connect(reedFormant);
    reedFormant.connect(formantGain);
    formantGain.connect(lowpass);

    lowpass.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    ctxRef.current = ctx;
    droneGainRef.current = droneBus;
    swaraGainRef.current = swaraBus;
    buzzBusRef.current = shaper;
    masterGainRef.current = masterGain;

    return ctx;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    const now = ctx.currentTime;

    if (droneGainRef.current) {
      droneGainRef.current.gain.setTargetAtTime(droneBalance, now, 0.03);
    }
    if (swaraGainRef.current) {
      swaraGainRef.current.gain.setTargetAtTime(swaraBalance, now, 0.03);
    }
  }, [droneBalance, swaraBalance]);

  useEffect(() => {
    const ctx = ctxRef.current;
    const gainNode = masterGainRef.current;
    if (!ctx || !gainNode) return;

    const now = ctx.currentTime;
    const droneActive = isPlaying && !isPaused && droneBalance > 0;
    const swaraActive =
      (heldSemis.length > 0 || activeSwaraSemi !== null || isPlayingScale) && swaraBalance > 0;
    const target = droneActive || swaraActive ? volume * 0.6 : 0;

    gainNode.gain.cancelScheduledValues(now);
    if (isPlayingScale) {
      gainNode.gain.setValueAtTime(target, now);
    } else {
      gainNode.gain.setTargetAtTime(target, now, droneActive || swaraActive ? 0.04 : 0.08);
    }
  }, [isPlaying, isPaused, isPlayingScale, heldSemis.length, activeSwaraSemi, volume, droneBalance, swaraBalance]);

  useEffect(() => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    const now = ctx.currentTime;
    const voices = heldVoicesRef.current;

    Object.entries(voices).forEach(([semiStr, handle]) => {
      const semi = Number(semiStr);
      const nextFreq = saHz * Math.pow(2, semi / 12);
      handle.freq = nextFreq;
      try {
        handle.osc1.frequency.setTargetAtTime(nextFreq, now, 0.03);
        handle.osc2.frequency.setTargetAtTime(nextFreq, now, 0.03);
        handle.oscHarm.frequency.setTargetAtTime(nextFreq * 2, now, 0.03);
      } catch {
        // Ignore if oscillator already stopped
      }
    });
  }, [saHz]);

  const playStepNote = useCallback(
    (freq: number, buttonIdx: number | null, holdSec = 5.6, gainScale = 1.0) => {
      const ctx = ensureEngine();
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      if (!droneGainRef.current) return;

      const now = ctx.currentTime;

      if (buttonIdx !== null) {
        setActiveStep(buttonIdx);
        setTimeout(() => {
          setActiveStep((prev) => (prev === buttonIdx ? null : prev));
        }, 550);
      }

      const voiceGain = ctx.createGain();
      voiceGain.gain.setValueAtTime(0.0001, now);
      voiceGain.gain.linearRampToValueAtTime(0.28 * gainScale, now + 0.07);
      voiceGain.gain.setTargetAtTime(0.18 * gainScale, now + 0.14, 1.3);
      voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + holdSec);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, now);
      osc1.detune.setValueAtTime(-3.5, now);

      const osc2 = ctx.createOscillator();
      osc2.type = 'sawtooth';
      osc2.frequency.setValueAtTime(freq, now);
      osc2.detune.setValueAtTime(3.5, now);

      const oscHarm = ctx.createOscillator();
      oscHarm.type = 'sawtooth';
      oscHarm.frequency.setValueAtTime(freq * 2, now);
      oscHarm.detune.setValueAtTime(1.5, now);

      const harmGain = ctx.createGain();
      harmGain.gain.setValueAtTime(0.02, now);
      harmGain.gain.linearRampToValueAtTime(0.35, now + 0.28);
      harmGain.gain.exponentialRampToValueAtTime(0.0001, now + holdSec * 0.9);

      osc1.connect(voiceGain);
      osc2.connect(voiceGain);
      oscHarm.connect(harmGain);
      harmGain.connect(voiceGain);
      voiceGain.connect(droneGainRef.current);

      osc1.start(now);
      osc2.start(now);
      oscHarm.start(now);

      osc1.stop(now + holdSec + 0.08);
      osc2.stop(now + holdSec + 0.08);
      oscHarm.stop(now + holdSec + 0.08);
    },
    [ensureEngine]
  );

  const startHeldSwara = useCallback(
    (semi: number) => {
      const ctx = ensureEngine();
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      if (!swaraGainRef.current) return;

      const voices = heldVoicesRef.current ?? {};
      if (voices[semi]) {
        voices[semi].stop();
        delete voices[semi];
      }

      const now = ctx.currentTime;
      const master = masterGainRef.current;
      if (master && swaraBalanceRef.current > 0) {
        master.gain.cancelScheduledValues(now);
        master.gain.setTargetAtTime(volumeRef.current * 0.6, now, 0.02);
      }

      const freq = saHz * Math.pow(2, semi / 12);
      setActiveSwaraSemi(semi);
      setHeldSemis((prev) => (prev.includes(semi) ? prev : [...prev, semi]));

      // 1x = 0.6s hold, 2x = 1.2s hold, 3x = 1.8s hold
      const holdSec = 0.6 * deerghamMultiplier;
      // 1x = 0.25s release, 2x = 0.50s release, 3x = 0.75s release
      const releaseSec = 0.25 * deerghamMultiplier;

      const voiceGain = ctx.createGain();
      voiceGain.gain.cancelScheduledValues(now);
      voiceGain.gain.setValueAtTime(0.0001, now);
      voiceGain.gain.linearRampToValueAtTime(0.28, now + 0.05);
      voiceGain.gain.linearRampToValueAtTime(0.24, now + 0.05 + holdSec);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, now);
      osc1.detune.setValueAtTime(-3.5, now);

      const osc2 = ctx.createOscillator();
      osc2.type = 'sawtooth';
      osc2.frequency.setValueAtTime(freq, now);
      osc2.detune.setValueAtTime(3.5, now);

      const oscHarm = ctx.createOscillator();
      oscHarm.type = 'sawtooth';
      oscHarm.frequency.setValueAtTime(freq * 2, now);
      oscHarm.detune.setValueAtTime(1.5, now);

      const harmGain = ctx.createGain();
      harmGain.gain.cancelScheduledValues(now);
      harmGain.gain.setValueAtTime(0.02, now);
      harmGain.gain.linearRampToValueAtTime(0.34, now + 0.12);
      harmGain.gain.linearRampToValueAtTime(0.28, now + 0.12 + holdSec);

      osc1.connect(voiceGain);
      osc2.connect(voiceGain);
      oscHarm.connect(harmGain);
      harmGain.connect(voiceGain);
      voiceGain.connect(swaraGainRef.current);

      osc1.start(now);
      osc2.start(now);
      oscHarm.start(now);

      const stopVoice = () => {
        const t = ctx.currentTime;
        try {
          const currentVoice = Math.max(0.0001, voiceGain.gain.value);
          voiceGain.gain.cancelScheduledValues(t);
          voiceGain.gain.setValueAtTime(currentVoice, t);
          voiceGain.gain.linearRampToValueAtTime(0.0001, t + releaseSec);

          const currentHarm = Math.max(0.0001, harmGain.gain.value);
          harmGain.gain.cancelScheduledValues(t);
          harmGain.gain.setValueAtTime(currentHarm, t);
          harmGain.gain.linearRampToValueAtTime(0.0001, t + releaseSec);

          osc1.stop(t + releaseSec + 0.03);
          osc2.stop(t + releaseSec + 0.03);
          oscHarm.stop(t + releaseSec + 0.03);
        } catch {
          // Already stopped
        }
      };

      voices[semi] = {
        freq,
        osc1,
        osc2,
        oscHarm,
        stop: stopVoice,
      };
    },
    [deerghamMultiplier, ensureEngine, saHz]
  );

  const releaseHeldSwara = useCallback((semi: number) => {
    const voices = heldVoicesRef.current ?? {};
    if (voices[semi]) {
      voices[semi].stop();
      delete voices[semi];
    }
    setHeldSemis((prev) => prev.filter((item) => item !== semi));
    setActiveSwaraSemi((prev) => (prev === semi ? null : prev));
  }, []);

  const stopAllVoicesSilent = useCallback(() => {
    const voices = heldVoicesRef.current ?? {};
    Object.keys(voices).forEach((key) => {
      const handle = voices[Number(key)];
      if (handle) {
        handle.stop();
      }
      delete voices[Number(key)];
    });
  }, []);

  const releaseAllHeldSwaras = useCallback(() => {
    stopAllVoicesSilent();
    setHeldSemis([]);
    setActiveSwaraSemi(null);
  }, [stopAllVoicesSilent]);

  const stopScalePlayback = useCallback(() => {
    scaleTimersRef.current.forEach((id) => clearTimeout(id));
    scaleTimersRef.current = [];
    if (activeScaleVoiceRef.current) {
      activeScaleVoiceRef.current.stop();
      activeScaleVoiceRef.current = null;
    }
    setIsPlayingScale(false);
    setActiveSwaraSemi(null);
  }, []);

  const handlePlayArohanaAvarohana = useCallback(async () => {
    if (isPlayingScale) {
      stopScalePlayback();
      return;
    }

    stopScalePlayback();

    const ctx = ensureEngine();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    if (!swaraGainRef.current || !masterGainRef.current) return;

    const targetMaster = swaraBalanceRef.current > 0 ? volumeRef.current * 0.6 : 0;
    const t0 = ctx.currentTime;
    masterGainRef.current.gain.cancelScheduledValues(t0);
    masterGainRef.current.gain.setValueAtTime(targetMaster, t0);

    setIsPlayingScale(true);

    const playSingleScaleNote = (semi: number, durationSec: number) => {
      if (activeScaleVoiceRef.current) {
        activeScaleVoiceRef.current.stop();
        activeScaleVoiceRef.current = null;
      }

      setActiveSwaraSemi(semi);
      const freq = saHz * Math.pow(2, semi / 12);
      const now = ctx.currentTime;

      const noteGain = ctx.createGain();
      noteGain.gain.setValueAtTime(0.0001, now);
      noteGain.gain.linearRampToValueAtTime(0.24, now + 0.02);
      noteGain.gain.setValueAtTime(0.22, now + Math.max(0.03, durationSec - 0.08));
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, now);
      osc1.detune.setValueAtTime(-3, now);

      const osc2 = ctx.createOscillator();
      osc2.type = 'sawtooth';
      osc2.frequency.setValueAtTime(freq, now);
      osc2.detune.setValueAtTime(3, now);

      osc1.connect(noteGain);
      osc2.connect(noteGain);
      noteGain.connect(swaraGainRef.current!);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + durationSec + 0.01);
      osc2.stop(now + durationSec + 0.01);

      activeScaleVoiceRef.current = {
        stop: () => {
          try {
            osc1.stop();
            osc2.stop();
            osc1.disconnect();
            osc2.disconnect();
            noteGain.disconnect();
          } catch {
            // Already stopped
          }
        },
      };
    };

    const stepMs = 520;
    const noteDurationSec = 0.44;
    let stepIdx = 0;

    const advanceStep = () => {
      if (stepIdx >= scaleSequenceSemis.length) {
        if (activeScaleVoiceRef.current) {
          activeScaleVoiceRef.current.stop();
          activeScaleVoiceRef.current = null;
        }
        setIsPlayingScale(false);
        setActiveSwaraSemi(null);
        scaleTimersRef.current = [];
        return;
      }

      playSingleScaleNote(scaleSequenceSemis[stepIdx], noteDurationSec);
      stepIdx += 1;

      const nextTimer = setTimeout(advanceStep, stepMs);
      scaleTimersRef.current = [nextTimer];
    };

    const initialTimer = setTimeout(advanceStep, 80);
    scaleTimersRef.current = [initialTimer];
  }, [ensureEngine, isPlayingScale, saHz, scaleSequenceSemis, stopScalePlayback]);

  const maxSemi = includeTaraSthayi ? 19 : 12;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'SELECT' || target.tagName === 'INPUT' || target.isContentEditable)) {
        return;
      }
      const semi = KEYBOARD_MAP.indexOf(e.key.toLowerCase());
      if (semi !== -1 && semi <= maxSemi) {
        e.preventDefault();
        startHeldSwara(semi);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const semi = KEYBOARD_MAP.indexOf(e.key.toLowerCase());
      if (semi !== -1) {
        releaseHeldSwara(semi);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [maxSemi, releaseHeldSwara, startHeldSwara]);

  const runCycle = useCallback(() => {
    if (!activeFlagRef.current) return;
    const steps = patternRef.current;
    const idx = stepIndexRef.current % steps.length;
    const item = steps[idx];

    playStepNote(item.freq, item.buttonIdx, 5.8);
    stepIndexRef.current = idx + 1;
    timerRef.current = setTimeout(runCycle, item.intervalMs);
  }, [playStepNote]);

  const handleStartOrResume = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const ctx = ensureEngine();
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    if (!isPlaying) {
      stepIndexRef.current = 0;
    }
    setIsPlaying(true);
    setIsPaused(false);
    activeFlagRef.current = true;
    runCycle();
  };

  const handlePause = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    activeFlagRef.current = false;
    setIsPaused(true);
    setActiveStep(null);
  };

  const handleStop = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    stopScalePlayback();
    releaseAllHeldSwaras();
    activeFlagRef.current = false;
    stepIndexRef.current = 0;
    setIsPlaying(false);
    setIsPaused(false);
    setActiveStep(null);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      scaleTimersRef.current.forEach((id) => clearTimeout(id));
      if (activeScaleVoiceRef.current) {
        activeScaleVoiceRef.current.stop();
        activeScaleVoiceRef.current = null;
      }
      stopAllVoicesSilent();
      if (ctxRef.current) {
        void ctxRef.current.close();
        ctxRef.current = null;
      }
    };
  }, [stopAllVoicesSilent]);

  const currentPitch = PITCHES[pitchIdx];

  const { madhyaSwaraKeys, taraSwaraKeys } = useMemo(() => {
    const parentSwaras = currentRaga.swaras;

    const allKeys = Array.from({ length: maxSemi + 1 }, (_, semi) => {
      const pitchName = PITCHES[(pitchIdx + semi) % 12].key;
      const isTara = semi > 12;
      const baseMatch = parentSwaras.find((s) => s.semi === semi % 12);

      let swaraLabel = SEMI_TO_DEFAULT_SWARA[semi] ?? `S+${semi}`;
      let inRaga = false;

      if (baseMatch) {
        swaraLabel = isTara ? `${baseMatch.swara.replace("'", '')}'` : baseMatch.swara;
        inRaga = semi <= 12 || includeTaraSthayi;
      }

      const isAnchor =
        swaraLabel === 'Sa' ||
        swaraLabel === "Sa'" ||
        swaraLabel === 'Pa' ||
        swaraLabel === "Pa'";

      return {
        semi,
        pitchName,
        swaraLabel,
        inRaga,
        isAnchor,
        shortcut: KEYBOARD_MAP[semi]?.toUpperCase() ?? '',
      };
    });

    return {
      madhyaSwaraKeys: allKeys.slice(0, 13), // Row 1: Sa (0) through Sa' (12)
      taraSwaraKeys: allKeys.slice(13),     // Row 2: R1' (13) through Pa' (19) when High Notes is On
    };
  }, [currentRaga, includeTaraSthayi, maxSemi, pitchIdx]);

  const renderSwaraButton = (k: (typeof madhyaSwaraKeys)[number]) => {
    const isHeld = heldSemis.includes(k.semi) || activeSwaraSemi === k.semi;
    const swaraMark = isHeld ? '♪' : k.isAnchor ? '𝄞' : k.inRaga ? '●' : '·';

    return (
      <button
        key={k.semi}
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          e.preventDefault();
          startHeldSwara(k.semi);
        }}
        onPointerUp={() => releaseHeldSwara(k.semi)}
        onPointerLeave={() => {
          if (heldSemis.includes(k.semi)) {
            releaseHeldSwara(k.semi);
          }
        }}
        onPointerCancel={() => releaseHeldSwara(k.semi)}
        title={`${k.swaraLabel} (${k.pitchName}) · Key ${k.shortcut}`}
        className={`reed-key ${k.inRaga ? 'selected' : ''} ${isHeld ? 'plucking' : ''}`}
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          width: '100%',
          minWidth: 0,
          minHeight: isMobile ? '62px' : '56px',
          padding: isMobile ? '14px 4px 8px' : '12px 1px 6px',
          borderRadius: isMobile ? '8px' : '6px',
          opacity: k.inRaga ? 1 : 0.45,
          transform: isHeld ? 'translateY(2px) scale(0.97)' : 'none',
          transition: 'transform 0.08s ease, opacity 0.15s ease',
          touchAction: 'none',
          userSelect: 'none',
          WebkitUserSelect: 'none',
        }}
      >
        {!isMobile && k.shortcut && (
          <span
            style={{
              position: 'absolute',
              top: '2px',
              right: '2px',
              fontSize: '0.48rem',
              lineHeight: 1,
              padding: '1px 2px',
              borderRadius: '3px',
              background: 'rgba(20, 12, 6, 0.22)',
              opacity: 0.78,
              userSelect: 'none',
              WebkitUserSelect: 'none',
            }}
          >
            {k.shortcut}
          </span>
        )}
        <span
          style={{
            fontSize: isMobile ? '0.68rem' : '0.55rem',
            lineHeight: 1,
            marginBottom: isMobile ? '3px' : '2px',
          }}
          aria-hidden="true"
        >
          {swaraMark}
        </span>
        <span
          style={{
            fontWeight: 700,
            fontSize: isMobile ? '0.92rem' : '0.72rem',
            lineHeight: 1.15,
            whiteSpace: 'nowrap',
          }}
        >
          {k.swaraLabel}
        </span>
        <span
          className="reed-kattai"
          style={{
            fontSize: isMobile ? '0.66rem' : '0.54rem',
            lineHeight: 1.15,
            marginTop: '2px',
            whiteSpace: 'nowrap',
          }}
        >
          {k.pitchName}
        </span>
      </button>
    );
  };

  return (
    <div
      className="box-backdrop"
      style={{
        padding: isMobile ? '10px 8px 24px' : undefined,
        userSelect: 'none',
        WebkitUserSelect: 'none',
      }}
    >
      <div
        className="shruti-box-casing"
        style={{
          width: '100%',
          maxWidth: isMobile ? '100%' : undefined,
          borderRadius: isMobile ? '16px' : undefined,
        }}
      >
        <div
          className="brass-faceplate"
          style={{ padding: isMobile ? '12px 10px' : undefined }}
        >
          {/* Plain-language header so any first-time visitor knows what this tool does */}
          <div
            className="box-header"
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'stretch',
              gap: '6px',
            }}
          >
            <div className="d-flex flex-wrap align-items-baseline justify-content-between gap-2">
              <h1
                className="box-brand mb-0"
                style={{ fontSize: isMobile ? '1.05rem' : '1.2rem' }}
              >
                Carnatic Tanpura· Sa Pa Sa&apos;
              </h1>
              <div className="box-pitch-readout">
                {currentPitch.key} ({currentPitch.kattai} Kattai) · {saHz.toFixed(1)} Hz
                {centsOffset !== 0 ? ` (${centsOffset > 0 ? `+${centsOffset}` : centsOffset}¢)` : ''}
              </div>
            </div>
            <p className="small mb-0 opacity-85">
              Indian classical drone &amp; scale tool for singing practice. Pick a comfortable base pitch, tap <strong>Start Drone</strong> or tap <strong>Auto-Play Scale</strong> or press note keys.
            </p>
          </div>

          <div className="tanpura-deck">
            <div className="small opacity-75 mb-1">
              Background Drone Notes (Tap any pad to preview):
            </div>
            <div
              className="tanpura-strings-row"
              style={{
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: isMobile ? '6px' : undefined,
              }}
            >
              {stringButtons.map((btn, idx) => (
                <button
                  key={btn.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => playStepNote(btn.freq, idx, 5.0)}
                  className={`peg-string-btn ${activeStep === idx ? 'plucking' : ''}`}
                  style={{ minHeight: isMobile ? '52px' : undefined }}
                >
                  <span className="peg-label">{btn.label}</span>
                  <span className="peg-sub">{btn.sub}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="small opacity-75 mt-2 mb-1">
            Select Starting Vocal Pitch (C to B / 1 to 7 Kattai):
          </div>
          <div
            className="reed-keys-grid"
            style={
              isMobile
                ? {
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                    gap: '6px',
                  }
                : undefined
            }
          >
            {PITCHES.map((p, idx) => (
              <button
                key={p.key}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setPitchIdx(idx)}
                className={`reed-key ${pitchIdx === idx ? 'selected' : ''}`}
                style={{ minHeight: isMobile ? '48px' : undefined }}
              >
                <span>{p.key}</span>
                <span className="reed-kattai">{p.kattai}</span>
              </button>
            ))}
          </div>

          <div
            className="box-controls mt-2"
            style={
              isMobile
                ? {
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '8px',
                  }
                : undefined
            }
          >
            {!isPlaying || isPaused ? (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleStartOrResume}
                className="power-toggle-btn on"
                style={{ minHeight: isMobile ? '42px' : undefined }}
              >
                {isPaused ? 'Resume Drone' : 'Start Drone'}
              </button>
            ) : (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handlePause}
                className="power-toggle-btn"
                style={{ minHeight: isMobile ? '42px' : undefined }}
              >
                Pause
              </button>
            )}

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleStop}
              className="mini-toggle-btn"
              style={{ minHeight: isMobile ? '42px' : undefined }}
              disabled={!isPlaying && !isPaused && heldSemis.length === 0 && !isPlayingScale}
            >
              Stop All
            </button>

            <label
              className="volume-box"
              style={isMobile ? { gridColumn: '1 / -1', justifyContent: 'space-between' } : undefined}
            >
              <span>Master Vol</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.02"
                value={volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                style={isMobile ? { width: '68%' } : undefined}
              />
            </label>

            <div
              className="small fw-semibold"
              style={isMobile ? { gridColumn: '1 / -1' } : undefined}
            >
              {activeSwaraInfo
                ? `Playing Note: ${activeSwaraInfo.label} · ${activeSwaraInfo.freq.toFixed(1)} Hz`
                : 'Playing Note: None'}
            </div>
          </div>

          <div
            className="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-2 pt-2"
            style={{ borderTop: '1px solid rgba(180, 130, 55, 0.25)' }}
          >
            <div
              className="d-flex flex-wrap align-items-center gap-2"
              style={{ flex: isMobile ? '1 1 100%' : '1 1 auto' }}
            >
              <label
                className="volume-box"
                style={isMobile ? { flex: '1 1 100%', justifyContent: 'space-between' } : undefined}
              >
                <span>Drone Vol</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.02"
                  value={droneBalance}
                  onChange={(e) => setDroneBalance(parseFloat(e.target.value))}
                  style={isMobile ? { width: '68%' } : undefined}
                />
              </label>

              <label
                className="volume-box"
                style={isMobile ? { flex: '1 1 100%', justifyContent: 'space-between' } : undefined}
              >
                <span>Note Keys Vol</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.02"
                  value={swaraBalance}
                  onChange={(e) => setSwaraBalance(parseFloat(e.target.value))}
                  style={isMobile ? { width: '68%' } : undefined}
                />
              </label>
            </div>

            <div
              className="d-flex flex-wrap align-items-center gap-2"
              style={{ width: isMobile ? '100%' : undefined }}
            >
              <label
                className="volume-box"
                title="Fine-tune pitch offset in cents"
                style={isMobile ? { flex: '1 1 auto', justifyContent: 'space-between' } : undefined}
              >
                <span>
                  Fine Tune: {centsOffset > 0 ? `+${centsOffset}¢` : `${centsOffset}¢`}
                </span>
                <input
                  type="range"
                  min="-50"
                  max="50"
                  step="1"
                  value={centsOffset}
                  onChange={(e) => setCentsOffset(parseInt(e.target.value, 10))}
                  style={isMobile ? { width: '58%' } : undefined}
                />
              </label>

              {centsOffset !== 0 && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setCentsOffset(0)}
                  className="mini-toggle-btn"
                  style={{ minHeight: isMobile ? '36px' : undefined }}
                >
                  0¢
                </button>
              )}
            </div>
          </div>

          <div
            className="melakarta-deck mt-3 pt-2"
            style={{ borderTop: '1px solid rgba(180, 130, 55, 0.35)' }}
          >
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
              <div className="d-flex align-items-center gap-2 flex-grow-1">
                <label
                  htmlFor="melakarta-select"
                  className="small fw-semibold mb-0"
                  style={{ whiteSpace: 'nowrap' }}
                >
                  Raga Scale (Melakarta):
                </label>
                <select
                  id="melakarta-select"
                  className="form-select form-select-sm"
                  value={selectedRagaIdx}
                  onChange={(e) => {
                    stopScalePlayback();
                    releaseAllHeldSwaras();
                    setSelectedRagaIdx(Number(e.target.value));
                    e.currentTarget.blur();
                  }}
                >
                  {MELAKARTA_RAGAS.map((r, idx) => (
                    <option key={r.num} value={idx}>
                      #{r.num} {r.name}
                    </option>
                  ))}
                </select>
              </div>

              <div
                className="d-flex flex-wrap align-items-center gap-2"
                style={{ width: isMobile ? '100%' : undefined }}
              >
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => void handlePlayArohanaAvarohana()}
                  className={`mini-toggle-btn ${isPlayingScale ? 'active' : ''}`}
                  style={{
                    flex: isMobile ? '1 1 45%' : undefined,
                    minHeight: isMobile ? '38px' : undefined,
                  }}
                >
                  {isPlayingScale ? 'Stop Scale' : 'Auto-Play Scale (↑↓)'}
                </button>

                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    stopScalePlayback();
                    releaseAllHeldSwaras();
                    setIncludeTaraSthayi((prev) => !prev);
                  }}
                  className={`mini-toggle-btn ${includeTaraSthayi ? 'active' : ''}`}
                  style={{
                    flex: isMobile ? '1 1 45%' : undefined,
                    minHeight: isMobile ? '38px' : undefined,
                  }}
                >
                  {includeTaraSthayi ? 'High Notes: On' : 'High Notes: Off'}
                </button>

                <div
                  className="d-flex align-items-center gap-1"
                  style={{ flex: isMobile ? '1 1 100%' : undefined }}
                  title="Note hold & release length (Deergham)"
                >
                  <span className="small opacity-75 me-1">Hold:</span>
                  {[
                    { label: '1x', val: 1 },
                    { label: '2x', val: 2 },
                    { label: '3x', val: 3 },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setDeerghamMultiplier(opt.val)}
                      className={`mini-toggle-btn ${deerghamMultiplier === opt.val ? 'active' : ''}`}
                      style={{
                        flex: isMobile ? '1 1 0' : undefined,
                        minHeight: isMobile ? '36px' : undefined,
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="small mb-2">
              <div>
                <strong>Arohana (Ascending):</strong> {arohanaAvarohanaText.asc}
              </div>
              <div>
                <strong>Avarohana (Descending):</strong> {arohanaAvarohanaText.desc}
              </div>
            </div>

            <div className="small opacity-75 mb-1">
              Highlighted keys belong to this raga · Press &amp; hold to play a note:
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isMobile
                  ? 'repeat(4, minmax(0, 1fr))'
                  : 'repeat(13, minmax(0, 1fr))',
                gap: isMobile ? '6px' : '3px',
              }}
            >
              {madhyaSwaraKeys.map(renderSwaraButton)}
            </div>

            {includeTaraSthayi && taraSwaraKeys.length > 0 && (
              <div
                className={isMobile ? 'mt-2' : 'mt-1'}
                style={{
                  display: 'grid',
                  gridTemplateColumns: isMobile
                    ? 'repeat(4, minmax(0, 1fr))'
                    : 'repeat(13, minmax(0, 1fr))',
                  gap: isMobile ? '6px' : '3px',
                }}
              >
                {taraSwaraKeys.map(renderSwaraButton)}
              </div>
            )}

            <div className="small opacity-75 mt-2">
              Tip: Keep <strong>Drone Vol</strong> slightly lower than your voice when singing practice scales (Sarali Varisai) or holding Sa and Pa.
            </div>
          </div>

          <footer
            className="small opacity-75 mt-3 pt-2 text-center"
            style={{ borderTop: '1px solid rgba(180, 130, 55, 0.25)' }}
          >
            © {new Date().getFullYear()} Carnatic Tanpura | by Swathi Bommaraju| All rights reserved.
          </footer>
        </div>
      </div>
    </div>
  );
}