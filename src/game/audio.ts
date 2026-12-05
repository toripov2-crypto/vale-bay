export class ProceduralAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private tireGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private initialized = false;

  public unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42;
      this.masterGain.connect(this.ctx.destination);

      // Shared white noise buffer
      const sr = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, sr * 1.5, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Engine synth
      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc2.type = 'triangle';
      this.engineOsc1.frequency.value = 55;
      this.engineOsc2.frequency.value = 110;

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 260;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOsc1.connect(this.engineFilter);
      this.engineOsc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      this.engineOsc1.start();
      this.engineOsc2.start();

      // Tire screech loop
      const tireNoise = this.ctx.createBufferSource();
      tireNoise.buffer = this.noiseBuffer;
      tireNoise.loop = true;
      const tireBp = this.ctx.createBiquadFilter();
      tireBp.type = 'bandpass';
      tireBp.frequency.value = 1450;
      tireBp.Q.value = 6.5;
      this.tireGain = this.ctx.createGain();
      this.tireGain.gain.value = 0;
      tireNoise.connect(tireBp);
      tireBp.connect(this.tireGain);
      this.tireGain.connect(this.masterGain);
      tireNoise.start();

      // Police siren loop
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'triangle';
      this.sirenOsc.frequency.value = 660;
      const sirenFilter = this.ctx.createBiquadFilter();
      sirenFilter.type = 'lowpass';
      sirenFilter.frequency.value = 1800;
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenOsc.connect(sirenFilter);
      sirenFilter.connect(this.sirenGain);
      this.sirenGain.connect(this.masterGain);
      this.sirenOsc.start();

      this.initialized = true;
    } catch {
      // Audio unavailable
    }
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateContinuous(
    inVehicle: boolean,
    speedNorm: number,
    throttle: number,
    skidIntensity: number,
    sirenProximity: number,
    timeSec: number,
  ) {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;

    if (this.engineGain && this.engineOsc1 && this.engineOsc2 && this.engineFilter) {
      if (inVehicle) {
        const gearCycle = (speedNorm * 3.8) % 1;
        const rpm = 0.25 + gearCycle * 0.55 + speedNorm * 0.35 + throttle * 0.15;
        const baseFreq = 44 + rpm * 105;
        this.engineOsc1.frequency.setTargetAtTime(baseFreq, t, 0.04);
        this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, t, 0.04);
        this.engineFilter.frequency.setTargetAtTime(220 + rpm * 620, t, 0.05);
        this.engineGain.gain.setTargetAtTime(0.09 + throttle * 0.07, t, 0.05);
      } else {
        this.engineGain.gain.setTargetAtTime(0, t, 0.08);
      }
    }

    if (this.tireGain) {
      this.tireGain.gain.setTargetAtTime(Math.min(0.14, skidIntensity * 0.14), t, 0.03);
    }

    if (this.sirenGain && this.sirenOsc) {
      if (sirenProximity > 0.01) {
        const wail = 640 + Math.sin(timeSec * 5.2) * 260;
        this.sirenOsc.frequency.setTargetAtTime(wail, t, 0.03);
        this.sirenGain.gain.setTargetAtTime(sirenProximity * 0.09, t, 0.06);
      } else {
        this.sirenGain.gain.setTargetAtTime(0, t, 0.08);
      }
    }
  }

  public playGunshot(kind: 'pistol' | 'smg' | 'shotgun' | 'rifle' | boolean = false) {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';

    let freqStart = 3200;
    let freqEnd = 240;
    let gainVal = 0.28;
    let dur = 0.14;

    if (kind === true || kind === 'rifle') {
      freqStart = 2400;
      freqEnd = 200;
      gainVal = 0.36;
      dur = 0.18;
    } else if (kind === 'shotgun') {
      freqStart = 1800;
      freqEnd = 90;
      gainVal = 0.52;
      dur = 0.28;
    } else if (kind === 'smg') {
      freqStart = 3600;
      freqEnd = 340;
      gainVal = 0.22;
      dur = 0.09;
    }

    filter.frequency.setValueAtTime(freqStart, t);
    filter.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + dur + 0.04);
  }

  public playImpact(strength = 0.6) {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.min(0.45, strength * 0.35), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  public playExplosion() {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(75, t + 0.9);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + 1.0);
  }

  public playWastedStinger() {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;

    // Deep sub-bass impact drop
    const subOsc = this.ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(105, t);
    subOsc.frequency.exponentialRampToValueAtTime(30, t + 1.35);
    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.45, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 1.45);
    subOsc.connect(subGain);
    subGain.connect(this.masterGain);
    subOsc.start(t);
    subOsc.stop(t + 1.5);

    // Muffled percussive thud
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(600, t);
    lp.frequency.exponentialRampToValueAtTime(90, t + 0.65);
    const thudGain = this.ctx.createGain();
    thudGain.gain.setValueAtTime(0.32, t);
    thudGain.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    src.connect(lp);
    lp.connect(thudGain);
    thudGain.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.75);

    // Eerie descending GTA death chord wash
    [220, 261.63, 311.13].forEach((freq) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + 0.08);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.74, t + 1.9);
      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, t + 0.08);
      filter.frequency.exponentialRampToValueAtTime(220, t + 1.9);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, t + 2.0);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain!);
      osc.start(t + 0.05);
      osc.stop(t + 2.05);
    });
  }

  public playHorn() {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    [340, 428].forEach((freq) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1100;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.11, t);
      g.gain.setValueAtTime(0.11, t + 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  public playCashRegister() {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    [1318.5, 1760, 2093].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + idx * 0.045);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.14, t + idx * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.045 + 0.24);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t + idx * 0.045);
      osc.stop(t + idx * 0.045 + 0.26);
    });
  }

  public playAlarmBeep() {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980, t);
    osc.frequency.setValueAtTime(740, t + 0.09);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1600;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.21);
  }

  public playChime() {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + idx * 0.06);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.12, t + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.06 + 0.28);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t + idx * 0.06);
      osc.stop(t + idx * 0.06 + 0.3);
    });
  }

  public dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.initialized = false;
  }
}
