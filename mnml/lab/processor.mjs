import { Engine } from "./engine.mjs";

class Groovebox extends AudioWorkletProcessor {
  constructor({ processorOptions }) {
    super();
    this.engine = new Engine(sampleRate, processorOptions.pattern);
    this.running = processorOptions.running ?? false;
    this.untilReport = 0;
    this.port.onmessage = ({ data }) => {
      if (data.pattern) this.engine.update(data.pattern);
      if (data.reset) this.engine.reset();
      if (data.running !== undefined) this.running = data.running;
    };
  }

  process(inputs, outputs) {
    const output = outputs[0][0];
    if (this.running) {
      const engine = this.engine;
      for (let i = 0; i < output.length; i++) output[i] = engine.sample();
      this.untilReport -= output.length;
      if (this.untilReport <= 0) {
        this.port.postMessage({
          tick: engine.tick - 1, peaks: engine.peaks, reduction: engine.duck.reduction,
        });
        engine.peaks.fill(0);
        this.untilReport = sampleRate / 40;
      }
    }
    return true;
  }
}

registerProcessor("mnml-groovebox", Groovebox);
