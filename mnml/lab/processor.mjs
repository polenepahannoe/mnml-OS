import { Engine } from "./engine.mjs";

class Groovebox extends AudioWorkletProcessor {
  constructor({ processorOptions }) {
    super();
    this.engine = new Engine(sampleRate, processorOptions.pattern);
    this.running = processorOptions.running ?? false;
    this.untilReport = 0;
    this.port.onmessage = ({ data }) => {
      const engine = this.engine;
      if (data.pattern) engine.update(data.pattern);
      if (data.clip) engine.clips.set(data.lane, data.clip);
      if (data.note) {
        const { lane, pitch, token } = data.note;
        engine.trigger(lane, pitch, 90, Infinity, false, token);
      }
      if (data.release !== undefined) engine.release(data.release);
      if (data.reset) engine.reset();
      else if (data.running === false) engine.silence();
      if (data.running !== undefined) this.running = data.running;
    };
  }

  process(inputs, outputs) {
    const [left, right] = outputs[0];
    const engine = this.engine;
    for (let i = 0; i < left.length; i++) {
      left[i] = engine.sample(this.running);
      if (right) right[i] = engine.right;
    }
    this.untilReport -= left.length;
    if (this.untilReport <= 0) {
      this.port.postMessage({
        tick: engine.tick - 1, peaks: engine.peaks, reduction: engine.reduction,
        master: engine.masterPeak, bass: engine.bassPeak,
      });
      engine.clearMeters();
      this.untilReport = sampleRate / 40;
    }
    return true;
  }
}

registerProcessor("mnml-groovebox", Groovebox);
