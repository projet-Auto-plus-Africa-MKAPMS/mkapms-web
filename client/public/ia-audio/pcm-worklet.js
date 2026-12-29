// Inactive AudioWorklet; no network, recording/storage, timer or device permission.
// Called only by the explicit standalone media controller. Audio graph measures
// the capture and actual samples rendered to destination, not provider state.
const RATE = 24000;
const FRAME = 480;
const MAX_CAPTURE_PENDING = 8; // 160ms; fail closed if host cannot keep up
const MAX_OUTPUT_FRAMES = 25; // 500ms audio queue
const clamp = (x) => Number.isFinite(x) ? Math.max(-1, Math.min(1, x)) : 0;
export class CaptureResampler {
  constructor(inputRate, onFrame) {
    if (!Number.isFinite(inputRate) || inputRate < RATE || inputRate > 192000) throw Error("PCM_SAMPLE_RATE");
    this.ratio = inputRate / RATE;
    this.onFrame = onFrame;
    this.reset();
  }
  reset() {
    this.remaining = this.ratio;
    this.sum = 0;
    this.position = 0;
    this.pcm = new Uint8Array(FRAME * 2);
    this.view = new DataView(this.pcm.buffer);
  }
  // Weighted average over the real source sample intervals; stable boundaries
  // across render quanta and arbitrary 44.1/48/96kHz source rates.
  push(source) {
    for (const raw of source) {
      let available = 1;
      const sample = clamp(raw);
      while (available > 1e-8) {
        const used = Math.min(available, this.remaining);
        this.sum += sample * used;
        this.remaining -= used;
        available -= used;
        if (this.remaining < 1e-8) {
          const s = clamp(this.sum / this.ratio);
          this.view.setInt16(this.position * 2, Math.round(s * (s < 0 ? 32768 : 32767)), true);
          this.position++;
          this.remaining = this.ratio;
          this.sum = 0;
          if (this.position === FRAME) {
            const frame = this.pcm;
            this.pcm = new Uint8Array(FRAME * 2);
            this.view = new DataView(this.pcm.buffer);
            this.position = 0;
            if (this.onFrame(frame) === false) return;
          }
        }
      }
    }
  }
}
class StandaloneVoiceProcessor extends (globalThis.AudioWorkletProcessor ?? class {}) {
  constructor() {
    super();
    this.closed = false;
    this.muted = false;
    this.captureGeneration = 0;
    this.volume = 1;
    this.pending = 0;
    this.queue = [];
    this.flushedThrough = 0;
    this.lastOutputGeneration = 0;
    this.outputCursor = 0;
    this.outputPhase = 0;
    this.renderCount = 0;
    this.captureSum = this.outputSum = 0;
    this.resampler = new CaptureResampler(globalThis.sampleRate, (frame) => {
      if (this.closed || this.muted) return false;
      if (this.pending >= MAX_CAPTURE_PENDING) { this.fail(); return false; }
      this.pending++;
      this.port.postMessage({ type: "capture", frame, generation: this.captureGeneration }, [frame.buffer]);
      return true;
    });
    this.port.onmessage = ({ data:m }) => {
      if (this.closed || !m || typeof m !== "object") return;
      if (m.type === "capture-ack") {
        if (this.pending < 1) this.fail();
        else this.pending--;
      } else if (m.type === "mute" && typeof m.value === "boolean" && Number.isSafeInteger(m.generation) && m.generation === this.captureGeneration+1) {
        this.muted = m.value;
        this.captureGeneration = m.generation;
        this.resampler.reset(); // no uncaptured partial frame survives mute
        this.captureSum = 0;
      } else if (m.type === "volume" && typeof m.value === "number" && Number.isFinite(m.value) && m.value >= 0 && m.value <= 1) {
        this.volume = m.value;
      } else if (m.type === "output" && m.frame instanceof Uint8Array && m.frame.byteLength === FRAME*2 &&
                 Number.isSafeInteger(m.generation) && m.generation>=1 && m.generation<=200) {
        if(m.generation<=this.flushedThrough)return; // defense against delayed stale worklet messages
        if(m.generation<this.lastOutputGeneration||this.queue.length>=MAX_OUTPUT_FRAMES){this.fail();return;}
        this.lastOutputGeneration=m.generation;
        const view = new DataView(m.frame.buffer, m.frame.byteOffset, m.frame.byteLength);
        const samples = new Float32Array(FRAME);
        for(let i=0;i<FRAME;i++) samples[i]=view.getInt16(i*2,true)/32768;
        this.queue.push({generation:m.generation,samples});
      } else if(m.type==="flush-output" && Number.isSafeInteger(m.generation) && m.generation>=1 && m.generation<=200 &&
                m.generation>this.flushedThrough && m.generation>=this.lastOutputGeneration){
        this.flushedThrough=m.generation;
        // The currently playing frame counts as queued. Discard its remaining
        // samples and any earlier generations, reset resample phase. No audio
        // from the microphone is ever monitored.
        if(this.queue[0]?.generation<=m.generation){this.outputCursor=0;this.outputPhase=0;}
        this.queue=this.queue.filter(f=>f.generation>m.generation);
        this.port.postMessage({type:"output-flushed",generation:m.generation});
      } else if (m.type === "close") this.close();
      else this.fail();
    };
  }
  close() {
    this.closed = true; this.queue.length = 0; this.resampler.reset();
    this.captureSum = this.outputSum = 0;
  }
  fail() { this.close(); this.port.postMessage({type:"fault"}); }
  process(inputs, outputs) {
    const out = outputs[0]?.[0];
    if (!out) return !this.closed;
    out.fill(0);
    if (this.closed) return false;
    const source = inputs[0]?.[0];
    if (!this.muted && source) this.resampler.push(source);
    if (this.closed) return false;
    for(let i=0;i<out.length;i++){
      const capture = this.muted ? 0 : clamp(source?.[i] ?? 0);
      this.captureSum += capture*capture;
      const frame = this.queue[0];
      // Zero-order output resampling. RMS reflects device-rate output after volume.
      // No source sample rendered by this graph is routed from the microphone to speaker.
      const sample = frame ? frame.samples[this.outputCursor]*this.volume : 0;
      out[i] = sample; this.outputSum += sample*sample;
      if (frame) {
        this.outputPhase += RATE/globalThis.sampleRate;
        if(this.outputPhase >= 1-1e-8){
          this.outputPhase-=1;this.outputCursor++;
          if(this.outputCursor===FRAME){this.outputCursor=0;this.queue.shift();this.port.postMessage({type:"output-rendered",generation:frame.generation});}
        }
      } else this.outputPhase=0;
      this.renderCount++;
      if(this.renderCount>=globalThis.sampleRate/25){ // 25 Hz measurement, no fabricated pulse
        this.port.postMessage({type:"level",capture:Math.sqrt(this.captureSum/this.renderCount),output:Math.sqrt(this.outputSum/this.renderCount)});
        this.renderCount=0;this.captureSum=this.outputSum=0;
      }
    }
    return true;
  }
}
export { StandaloneVoiceProcessor };
if (typeof globalThis.registerProcessor === "function") globalThis.registerProcessor("alhud-standalone-pcm", StandaloneVoiceProcessor);
