// Each note is [onset in seconds, Hz, duration, relative level, optional end Hz].
// The short switch click and the longer outcomes share the same soft attack.
const cues = {
  tap: {wave: 'sine', level: .14, notes: [
    [0, 880, .043, .78, 680], [.008, 1320, .035, .25, 1060],
  ]},
  finish: {wave: 'triangle', level: .22, notes: [
    [0, 587, .10, .44], [.085, 440, .14, .42], [.23, 196, .24, .68, 147],
  ]},
  win: {wave: 'triangle', level: .26, notes: [
    [0, 294, .30, .46], [.095, 370, .26, .49], [.19, 440, .32, .57],
    [.34, 587, .57, .65], [.35, 370, .44, .28], [.47, 880, .48, .24],
  ]},
  loss: {wave: 'triangle', level: .23, notes: [
    [0, 392, .25, .53], [.15, 349, .26, .50], [.32, 294, .58, .60],
    [.34, 147, .59, .40],
  ]},
  draw: {wave: 'sine', level: .24, notes: [
    [0, 392, .24, .62], [.22, 392, .36, .55], [.22, 294, .36, .32],
  ]},
  mvp: {wave: 'sine', level: .23, notes: [
    [0, 247, .36, .52, 294], [.12, 440, .40, .40], [.38, 587, .43, .33],
  ]},
};

const menus = '#welcome, #pause, #hud-editor, #visor-editor, #strike-panel, #squad-presentation, #match-result';

// Short recordings synthesized once from a soft impact, friction and damped metal.
const mechanical = {
  press: {duration:.10, body:182, ring:935, latch:.019, friction:.16},
  engage: {duration:.16, body:143, ring:716, latch:.041, friction:.25},
  release: {duration:.13, body:118, ring:523, latch:.027, friction:.32},
};

function switchBuffer(ctx, profile) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * profile.duration), ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  let noise = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / ctx.sampleRate, after = Math.max(0, t - profile.latch);
    const white = Math.random() * 2 - 1;
    noise += (white - noise) * .24;
    const body = Math.sin(Math.PI * 2 * profile.body * t) * Math.exp(-t * 85);
    const contact = noise * Math.exp(-t * 115) + white * profile.friction * Math.exp(-t * 235);
    const latch = t > profile.latch ? (noise + .23 * Math.sin(Math.PI * 2 * profile.ring * after)) * Math.exp(-after * 130) : 0;
    samples[i] = (.19 * body + .36 * contact + .22 * latch) * Math.min(1, t * 1500);
  }
  return buffer;
}

const studioSurfaces = '#welcome, #pause, #visor-editor, #charm-editor, #pixel-page, #hud-editor, #match-result';
function menuCue(button) {
  if (button.matches('#options-home, #close-converter, #return-menu, [data-act=close], [data-act=cancel-art], #hud-cancel')) return 'release';
  if (button.matches('#start, #resume, #begin-match, #open-visor, #open-converter, #configure-match, #home-options, #home-custom, [data-charm], [data-pick-mode], [data-act=save], #convert, #hud-save')) return 'engage';
  return 'press';
}

export class InterfaceAudio {
  constructor(engine) {
    this.engine = engine;
    this.active = new Set();
    this.buffers = new Map();
    this.lastTap = -Infinity;
    this.resumeTicket = 0;
  }

  get volume() {
    return this.engine.params.sound ? .65 * (this.engine.preferences.volumeInterface ?? .7) : 0;
  }

  bind(root) {
    // A click covers touch, mouse and keyboard activation exactly once. Capture
    // it before a menu button removes itself or stops event propagation.
    root.addEventListener('click', event => {
      const button = event.target.closest?.('button');
      if (!event.isTrusted || !button || button.disabled || button.closest('[hidden], [inert]')) return;
      if (button.id === 'strike-confirm') return; // Already has the dispatch sound.
      if (button.closest(studioSurfaces)) {
        this.play(menuCue(button), true);
      } else if (button.closest(menus) || button.matches('#map-button, #settings-button, #auto-reload')) {
        this.play('tap', true);
      }
    }, true);
    root.addEventListener('change', event => {
      const control = event.target;
      if (event.isTrusted && control.closest?.(menus + ', ' + studioSurfaces) && control.matches('select, input[type=checkbox], input[type=radio], input[type=range], input[type=color]')) {
        this.play('press', true);
      }
    });
    const converter = root.querySelector('#pixel-page iframe');
    converter?.addEventListener('load', () => {
      const doc = converter.contentDocument;
      if (!doc) return;
      doc.addEventListener('click', event => {
        const button = event.target.closest?.('button:not(.pixel), .file-btn');
        if (event.isTrusted && button && !button.disabled) this.play(menuCue(button), true);
      });
      doc.addEventListener('change', event => {
        if (event.isTrusted && event.target.matches('input, select')) this.play('press', true);
      });
    });
    const refreshVolume = () => { if (this.output) this.output.gain.value = this.volume; };
    root.addEventListener('input', refreshVolume);
    root.addEventListener('change', refreshVolume);
    root.addEventListener('visibilitychange', () => {
      const ctx = this.engine.ctx;
      if (!ctx) return;
      if (root.hidden) {
        this.resumeTicket++;
        for (const source of this.active) source.stop();
        this.wasRunning = ctx.state === 'running';
        if (this.wasRunning) ctx.suspend().catch(() => {});
      } else if (this.wasRunning) {
        this.wasRunning = false;
        ctx.resume().catch(() => {});
      }
    });
  }

  play(kind, gesture = false) {
    if (document.hidden || this.volume <= 0) return;
    const now = performance.now();
    if (kind === 'tap' || mechanical[kind]) {
      if (now - this.lastTap < 55) return;
      this.lastTap = now;
    }
    // Only real gestures create or unlock the context. A frame callback never
    // builds a second engine or queues a late fanfare while Safari is suspended.
    const ctx = gesture ? this.engine.getContext() : this.engine.ctx;
    if (!ctx) return;
    if (ctx.state === 'running') {
      this.emit(ctx, kind);
    } else if (gesture && ctx.state !== 'closed') {
      const ticket = ++this.resumeTicket;
      ctx.resume().then(() => {
        if (ticket === this.resumeTicket && ctx.state === 'running' && !document.hidden && this.volume > 0 && performance.now() - now < 400) {
          this.emit(ctx, kind);
        }
      }).catch(() => {});
    }
  }

  emit(ctx, kind) {
    if (!this.output) {
      this.output = ctx.createGain();
      this.output.connect(ctx.destination);
    }
    this.output.gain.value = this.volume;
    if (mechanical[kind]) {
      if (!this.buffers.has(kind)) this.buffers.set(kind, switchBuffer(ctx, mechanical[kind]));
      const source = ctx.createBufferSource();
      source.buffer = this.buffers.get(kind);
      source.playbackRate.value = .96 + Math.random() * .08;
      source.connect(this.output);
      this.active.add(source);
      source.onended = () => { source.disconnect(); this.active.delete(source); };
      source.start();
      return;
    }
    const cue = cues[kind];
    if (!cue) return;
    const start = ctx.currentTime;
    for (const [delay, pitch, duration, level, endPitch] of cue.notes) {
      const source = ctx.createOscillator(), envelope = ctx.createGain();
      const at = start + delay, end = at + duration;
      source.type = cue.wave;
      source.frequency.setValueAtTime(pitch, at);
      if (endPitch) source.frequency.exponentialRampToValueAtTime(endPitch, end);
      envelope.gain.setValueAtTime(.0001, at);
      envelope.gain.linearRampToValueAtTime(cue.level * level, at + Math.min(.013, duration * .14));
      envelope.gain.exponentialRampToValueAtTime(cue.level * level * .32, at + duration * .43);
      envelope.gain.exponentialRampToValueAtTime(.0001, end);
      source.connect(envelope);
      envelope.connect(this.output);
      this.active.add(source);
      source.onended = () => {
        source.disconnect();
        envelope.disconnect();
        this.active.delete(source);
      };
      source.start(at);
      source.stop(end);
    }
  }
}
