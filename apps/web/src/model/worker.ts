import { createFlow, type Land } from '@indus-flood-twin/flow';

/** Floods the land hour by hour. A newer request ends an older one. */
export interface Request {
  run: number;
  land: Land;
  rise: number;
  hours: number;
}

export type Answer =
  | { run: number; hour: number; depth: Float32Array<ArrayBuffer> }
  | { run: number; arrival: Float32Array<ArrayBuffer> };

let current = 0;
const pause = () => new Promise((resolve) => setTimeout(resolve));

self.onmessage = async ({ data: { run, land, rise, hours } }: MessageEvent<Request>) => {
  current = run;
  const send = (answer: Answer, data: Float32Array<ArrayBuffer>) =>
    self.postMessage(answer, { transfer: [data.buffer] });
  const flow = createFlow(land);
  flow.raise(rise);
  for (let hour = 1; hour <= hours; hour++) {
    flow.run(1);
    // Give a newer request the chance to arrive.
    await pause();
    if (run !== current) return;
    const depth = new Float32Array(flow.depth);
    send({ run, hour, depth }, depth);
  }
  const arrival = new Float32Array(flow.arrival);
  send({ run, arrival }, arrival);
};
