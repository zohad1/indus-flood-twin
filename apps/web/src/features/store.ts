import {
  coarsen,
  harm,
  type Land,
  type Language,
  type Name,
  parents,
  readTwin,
  type Twin,
  unpack,
  type Wall,
  withWalls,
} from '@indus-flood-twin/flow';
import { create } from 'zustand';
import { readHash, toHash } from '../lib/hash.ts';
import type { Answer, Request } from '../model/worker.ts';

export const HOURS = 48;
/** From this depth on, land counts as flooded, in metres. */
export const WET = 0.15;

export interface Entry {
  id: string;
  name: Name;
  river: Name;
  flood: number;
  check: { rise: number; match: number; found: number; right: number };
}

export interface Loaded {
  twin: Twin;
  land: Land;
  /** The cell of `land` that holds each cell of the file. */
  parent: Uint32Array;
}

/** One flood. The first frame is the land before it. The worker adds the others. */
export interface Flood {
  rise: number;
  walls: Wall[];
  frames: Float32Array[];
  arrival: Float32Array | null;
}

interface Session {
  language: Language;
  id: string | null;
  index: Entry[];
  loaded: Loaded | null;
  hasFailed: boolean;
  rise: number;
  walls: Wall[];
  flood: Flood | null;
  /** The same flood without embankments, to compare. */
  open: Flood | null;
  hour: number;
  isPlaying: boolean;
  /** Grows with every new frame, because frames are added to the floods themselves. */
  news: number;
  tool: 'look' | 'build';
  /** The cell of `land` that the visitor asks about. */
  spot: number | null;
  showsReal: boolean;
  go(language: Language, id: string | null): void;
  load(): Promise<void>;
  setRise(rise: number): void;
  setHour(hour: number): void;
  setPlaying(isPlaying: boolean): void;
  setTool(tool: 'look' | 'build'): void;
  ask(spot: number | null): void;
  addWall(wall: Wall): void;
  undoWall(): void;
  showReal(showsReal: boolean): void;
}

let worker: Worker | null = null;
let run = 0;
let queue: Flood[] = [];

async function get(path: string) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response;
}

const start = readHash(location.hash);
const nothing = {
  loaded: null,
  hasFailed: false,
  rise: 0,
  walls: [],
  flood: null,
  open: null,
  hour: 0,
  isPlaying: false,
  news: 0,
  tool: 'look' as const,
  spot: null,
  showsReal: false,
};

export const useSession = create<Session>()((set, state) => {
  /** Starts the first flood in the queue. The next one follows when it is ready. */
  function flow() {
    const flood = queue[0];
    const { loaded } = state();
    if (!flood || !loaded) return;
    const { land } = loaded;
    if (!worker) {
      worker = new Worker(new URL('../model/worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }: MessageEvent<Answer>) => {
        const now = queue[0];
        if (data.run !== run || !now) return;
        if ('arrival' in data) {
          now.arrival = data.arrival;
          queue.shift();
          flow();
        } else {
          now.frames.push(data.depth);
        }
        set({ news: state().news + 1 });
      };
    }
    const request: Request = {
      run: ++run,
      rise: flood.rise,
      hours: HOURS,
      land: {
        ...land,
        ground: withWalls(land.ground, land.river, flood.walls, land.width, land.height),
      },
    };
    worker.postMessage(request);
  }

  function begin() {
    const { loaded, rise, walls, open } = state();
    run++;
    queue = [];
    if (!loaded || rise === 0) {
      set({ flood: null, open: null, hour: 0, isPlaying: false });
      return;
    }
    const make = (walls: Wall[]): Flood => {
      const dry = new Float32Array(loaded.land.ground.length);
      const flood: Flood = { rise, walls, frames: [dry], arrival: null };
      queue.push(flood);
      return flood;
    };
    const hasOpen = open?.rise === rise && open.arrival !== null;
    const flood = make(walls);
    set({
      flood,
      open: walls.length === 0 ? flood : hasOpen ? open : make([]),
      hour: 0,
      isPlaying: true,
    });
    flow();
  }

  return {
    ...start,
    index: [],
    ...nothing,

    go(language, id) {
      const isNew = id !== state().id;
      history.replaceState(null, '', toHash(language, id));
      set({ language, id });
      if (isNew) {
        run++;
        queue = [];
        set(nothing);
        void state().load();
      }
    },

    async load() {
      set({ hasFailed: false });
      const { id } = state();
      try {
        if (state().index.length === 0) {
          set({ index: await get('/data/index.json').then((response) => response.json()) });
        }
        if (!id) return;
        if (!state().index.some((entry) => entry.id === id))
          return state().go(state().language, null);
        const file = await get(`/data/${id}.twin`).then((response) => response.arrayBuffer());
        const twin = readTwin(await unpack(file));
        if (state().id !== id) return;
        set({ loaded: { twin, land: coarsen(twin.land), parent: parents(twin.land) } });
      } catch {
        if (state().id === id) set({ hasFailed: true });
      }
    },

    setRise(rise) {
      if (rise === state().rise) return;
      set({ rise });
      begin();
    },
    setHour: (hour) => set({ hour, isPlaying: false }),
    setPlaying(isPlaying) {
      set(isPlaying && state().hour >= HOURS ? { isPlaying, hour: 0 } : { isPlaying });
    },
    setTool: (tool) => set({ tool }),
    ask: (spot) => set({ spot }),
    addWall(wall) {
      set({ walls: [...state().walls, wall] });
      begin();
    },
    undoWall() {
      set({ walls: state().walls.slice(0, -1) });
      begin();
    },
    showReal: (showsReal) => set({ showsReal }),
  };
});

/** Gives the text in the chosen language. */
export function useText() {
  const language = useSession((session) => session.language);
  return (text: Name) => text[language];
}

export const frameAt = (flood: Flood | null, hour: number) =>
  flood?.frames[Math.min(hour, flood.frames.length - 1)];

export function harmAt({ twin, parent }: Loaded, depth: Float32Array) {
  return harm(twin, (cell) => (depth[parent[cell] as number] as number) >= WET);
}

/** People who are dry because of the embankments, and people who are wet because of them. */
export function wallHarm({ twin, parent }: Loaded, open: Float32Array, walled: Float32Array) {
  const isWet = (depth: Float32Array, cell: number) =>
    (depth[parent[cell] as number] as number) >= WET;
  return {
    saved: harm(twin, (cell) => isWet(open, cell) && !isWet(walled, cell)).people,
    harmed: harm(twin, (cell) => !isWet(open, cell) && isWet(walled, cell)).people,
  };
}
