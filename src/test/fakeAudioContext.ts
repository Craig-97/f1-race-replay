/* A small stand-in for the Web Audio API that records what was built, for the start sound tests */

class FakeParam {
  value = 0;
  calls: { method: string; args: number[] }[] = [];

  private record(method: string, args: number[]) {
    this.calls.push({ method, args });
  }

  setValueAtTime(value: number, time: number) {
    this.value = value;
    this.record('setValueAtTime', [value, time]);
  }
  linearRampToValueAtTime(value: number, time: number) {
    this.value = value;
    this.record('linearRampToValueAtTime', [value, time]);
  }
  exponentialRampToValueAtTime(value: number, time: number) {
    this.value = value;
    this.record('exponentialRampToValueAtTime', [value, time]);
  }
  setTargetAtTime(value: number, ...timing: [time: number, constant: number]) {
    this.record('setTargetAtTime', [value, ...timing]);
  }
  cancelScheduledValues(time: number) {
    this.record('cancelScheduledValues', [time]);
  }

  /* The last value asked for */
  get target() {
    return this.calls.findLast(call => call.method !== 'cancelScheduledValues')?.args[0];
  }
}

export class FakeNode {
  type = '';
  curve: unknown = null;
  buffer: unknown = null;
  gain = new FakeParam();
  frequency = new FakeParam();
  detune = new FakeParam();
  loop = false;
  started = false;
  stopped = false;
  /* Seconds into its buffer it started from */
  offset = 0;
  constructor(readonly kind: string) {}
  connect = () => undefined;
  stop() {
    this.stopped = true;
  }
  start(_when = 0, offset = 0) {
    this.started = true;
    this.offset = offset;
  }
  getChannelData() {
    return new Float32Array(8);
  }
}

export class FakeAudioContext {
  static instances: FakeAudioContext[] = [];

  state: 'suspended' | 'running' | 'closed' = 'suspended';
  currentTime = 0;
  sampleRate = 8;
  destination = new FakeNode('destination');
  nodes: FakeNode[] = [];

  constructor() {
    FakeAudioContext.instances.push(this);
  }

  private make(kind: string) {
    const node = new FakeNode(kind);
    this.nodes.push(node);
    return node;
  }

  createGain = () => this.make('gain');
  createOscillator = () => this.make('oscillator');
  createWaveShaper = () => this.make('shaper');
  createBiquadFilter = () => this.make('filter');
  createBufferSource = () => this.make('source');
  createBuffer = () => this.make('buffer');
  decodeAudioData = (data: ArrayBuffer): Promise<unknown> =>
    data.byteLength > 0 ? Promise.resolve('crowd') : Promise.reject(new Error('Bad file'));

  resume() {
    this.state = 'running';
    return Promise.resolve();
  }
  suspend() {
    this.state = 'suspended';
    return Promise.resolve();
  }
  close() {
    this.state = 'closed';
    return Promise.resolve();
  }

  /* Oscillators made after the rev voice's three (carrier, sub, LFO): beeps and the launch */
  oscillators(type: string) {
    return this.nodes.filter(node => node.kind === 'oscillator' && node.type === type);
  }
}
