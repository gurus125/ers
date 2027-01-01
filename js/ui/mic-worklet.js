// Runs in the audio thread of the browser: hands the samples of the microphone to handset.js.
class Mic extends AudioWorkletProcessor {
  process(inputs) { const x = inputs[0] && inputs[0][0]; if (x) this.port.postMessage(x.slice()); return true; }
}
registerProcessor('ers-mic', Mic);
