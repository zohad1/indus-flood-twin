import {
  cellsUnder,
  type Land,
  type Town,
  type Twin,
  WALL,
  type Wall,
} from '@indus-flood-twin/flow';
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Raycaster,
  Scene,
  ShaderMaterial,
  Spherical,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { paintClay, paintReal } from './clay.ts';
import { shaper, surface } from './shape.ts';

export interface Events {
  onAsk(cell: number): void;
  onWall(wall: Wall): void;
}

const waterShader = {
  vertexShader: /* glsl */ `
    attribute float depth;
    varying float vDepth;
    varying vec3 vPlace;
    void main() {
      vDepth = depth;
      vPlace = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  // Turquoise where it is shallow, cobalt where it is deep, like glaze that ran together.
  fragmentShader: /* glsl */ `
    varying float vDepth;
    varying vec3 vPlace;
    void main() {
      if (vDepth < -0.5) discard;
      vec3 shallow = vec3(0.30, 0.76, 0.78);
      vec3 middle = vec3(0.06, 0.47, 0.70);
      vec3 deep = vec3(0.07, 0.17, 0.52);
      vec3 colour = mix(shallow, middle, smoothstep(0.1, 1.4, vDepth));
      colour = mix(colour, deep, smoothstep(1.2, 4.0, vDepth));
      vec3 normal = normalize(cross(dFdx(vPlace), dFdy(vPlace)));
      float shine = pow(max(dot(normal, normalize(vec3(-0.5, 1.0, -0.5))), 0.0), 60.0);
      gl_FragColor = vec4(colour + shine * 0.05, 1.0);
    }`,
};

/** The model of a district: clay, water, embankments and names. It is drawn only when it changes. */
export class Model {
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(28, 1, 1, 5000);
  private readonly renderer: WebGLRenderer;
  private readonly controls: OrbitControls;
  private readonly land: Land;
  private readonly tall: (metres: number) => number;
  private readonly water: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly real: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly walls: InstancedMesh;
  private readonly labels: { element: HTMLElement; place: Vector3 }[] = [];
  private readonly pin: HTMLElement;
  private readonly watcher: ResizeObserver;
  private readonly container: HTMLElement;
  private readonly events: Events;
  private spot: number | null = null;
  private built: Wall[] = [];
  private line: [number, number][] | null = null;
  private isBuilding = false;
  private isAsked = false;
  private zoomed = 1;

  constructor(container: HTMLElement, twin: Twin, land: Land, events: Events) {
    this.container = container;
    this.events = events;
    this.land = land;
    this.tall = shaper(land);
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const element = this.renderer.domElement;
    element.setAttribute('aria-hidden', 'true');
    container.append(element);

    const heights = Float32Array.from(land.ground, this.tall);
    const sheet = this.sheet(heights);
    const clay = new CanvasTexture(paintClay(twin));
    clay.colorSpace = SRGBColorSpace;
    clay.anisotropy = 8;
    this.scene.add(new Mesh(sheet, new MeshBasicMaterial({ map: clay })));
    this.scene.add(this.sides(heights));

    this.water = new Mesh(this.sheet(heights), new ShaderMaterial(waterShader));
    this.water.geometry.setAttribute(
      'depth',
      new BufferAttribute(new Float32Array(heights.length), 1),
    );
    this.water.visible = false;
    this.water.frustumCulled = false;
    this.scene.add(this.water);

    const stripes = new CanvasTexture(paintReal(twin));
    stripes.colorSpace = SRGBColorSpace;
    stripes.anisotropy = 8;
    this.real = new Mesh(
      sheet,
      new MeshBasicMaterial({ map: stripes, transparent: true, depthTest: false }),
    );
    this.real.renderOrder = 2;
    this.real.visible = false;
    this.scene.add(this.real);

    const most = 6000;
    this.walls = new InstancedMesh(
      new BoxGeometry(1.15, 1, 1.15),
      new MeshBasicMaterial({ color: 0xffffff }),
      most,
    );
    this.walls.count = 0;
    this.walls.frustumCulled = false;
    this.scene.add(this.walls);

    for (const town of twin.about.towns) this.label(town);
    this.pin = this.tag('pin');

    this.controls = new OrbitControls(this.camera, element);
    this.controls.minPolarAngle = 0.05;
    this.controls.maxPolarAngle = 1.15;
    this.controls.enablePan = false;
    this.controls.enableZoom = false;
    this.controls.addEventListener('change', this.draw);
    this.camera.position.setFromSpherical(new Spherical(1, 0.72, 0.14));
    element.addEventListener('pointerdown', this.press);
    element.addEventListener('pointermove', this.drag);
    element.addEventListener('pointerup', this.release);
    element.addEventListener('pointercancel', this.cancel);
    this.watcher = new ResizeObserver(this.fit);
    this.watcher.observe(container);
    this.setBuilding(false);
    this.fit();
  }

  /** A sheet with one corner for each cell. */
  private sheet(heights: Float32Array): BufferGeometry {
    const { width, height } = this.land;
    const places = new Float32Array(heights.length * 3);
    const texture = new Float32Array(heights.length * 2);
    heights.forEach((tall, i) => {
      const x = i % width;
      const y = (i - x) / width;
      places.set([x - (width - 1) / 2, tall, y - (height - 1) / 2], i * 3);
      texture.set([(x + 0.5) / width, 1 - (y + 0.5) / height], i * 2);
    });
    const corners = new Uint32Array((width - 1) * (height - 1) * 6);
    let at = 0;
    for (let y = 0; y < height - 1; y++) {
      for (let x = 0; x < width - 1; x++) {
        const i = y * width + x;
        corners.set([i, i + width, i + 1, i + 1, i + width, i + width + 1], at);
        at += 6;
      }
    }
    return new BufferGeometry()
      .setAttribute('position', new BufferAttribute(places, 3))
      .setAttribute('uv', new BufferAttribute(texture, 2))
      .setIndex(new BufferAttribute(corners, 1));
  }

  /** The cut sides of the slab. */
  private sides(heights: Float32Array): Mesh {
    const { width, height } = this.land;
    const around: number[] = [];
    for (let x = 0; x < width; x++) around.push((height - 1) * width + x);
    for (let y = height - 1; y >= 0; y--) around.push(y * width + width - 1);
    for (let x = width - 1; x >= 0; x--) around.push(x);
    for (let y = 0; y < height; y++) around.push(y * width);
    const base = Math.min(...around.map((i) => heights[i] as number)) - width * 0.035;
    const places: number[] = [];
    const colours: number[] = [];
    const corners: number[] = [];
    const turns = [0, width, width + height, 2 * width + height];
    around.forEach((i, at) => {
      const x = (i % width) - (width - 1) / 2;
      const z = Math.floor(i / width) - (height - 1) / 2;
      places.push(x, heights[i] as number, z, x, base, z);
      const side = turns.filter((start) => at >= start).length;
      const light = [0.36, 0.22, 0.3, 0.3][side - 1] as number;
      colours.push(light, light * 0.42, light * 0.24, light * 0.7, light * 0.28, light * 0.16);
      if (at + 1 < around.length && !turns.includes(at + 1)) {
        const c = at * 2;
        corners.push(c, c + 1, c + 2, c + 2, c + 1, c + 3);
      }
    });
    const geometry = new BufferGeometry()
      .setAttribute('position', new BufferAttribute(new Float32Array(places), 3))
      .setAttribute('color', new BufferAttribute(new Float32Array(colours), 3))
      .setIndex(corners);
    return new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true }));
  }

  private tag(kind: string): HTMLElement {
    const element = document.createElement('span');
    element.dataset.kind = kind;
    element.setAttribute('aria-hidden', 'true');
    element.hidden = true;
    this.container.append(element);
    return element;
  }

  private label({ name, x, y }: Town) {
    const element = this.tag('town');
    element.textContent = name;
    element.lang = 'en';
    const scale = this.land.cell / 180;
    this.labels.push({ element, place: this.place(Math.floor(y / scale), Math.floor(x / scale)) });
  }

  /** The point of the model above a cell. */
  private place(row: number, column: number): Vector3 {
    const { width, height, ground } = this.land;
    const y = Math.min(Math.max(row, 0), height - 1);
    const x = Math.min(Math.max(column, 0), width - 1);
    const tall = this.tall(ground[y * width + x] as number);
    return new Vector3(x - (width - 1) / 2, tall, y - (height - 1) / 2);
  }

  setWater(depth: Float32Array | undefined, wet: number) {
    this.water.visible = depth !== undefined;
    if (depth) {
      const sheet = this.water.geometry;
      const places = sheet.getAttribute('position') as BufferAttribute;
      const depths = sheet.getAttribute('depth') as BufferAttribute;
      const heights = surface(this.land, depth, wet);
      for (let i = 0; i < depth.length; i++) {
        const metres = heights[i] as number;
        const isDry = Number.isNaN(metres);
        // A sheet of water is a little thicker here, or it would vanish in the grain of the clay.
        places.setY(i, isDry ? -50 : this.tall(metres) + 0.12);
        depths.setX(i, isDry ? -100 : (depth[i] as number));
      }
      places.needsUpdate = true;
      depths.needsUpdate = true;
    }
    this.draw();
  }

  setWalls(walls: Wall[]) {
    this.built = walls;
    this.showWalls();
  }

  private showWalls() {
    const { width, height, ground } = this.land;
    const line = this.line ? [{ points: this.line }] : [];
    const cells = new Set(
      [...this.built, ...line].flatMap((wall) => [...cellsUnder(wall, width, height)]),
    );
    const matrix = new Matrix4();
    let count = 0;
    for (const cell of cells) {
      const bottom = this.tall(ground[cell] as number);
      const tall = Math.max(this.tall((ground[cell] as number) + WALL) - bottom, 1) + 1;
      const { x, z } = this.place(Math.floor(cell / width), cell % width);
      matrix.makeScale(1, tall, 1).setPosition(x, bottom + tall / 2 - 0.5, z);
      if (count < this.walls.instanceMatrix.count) this.walls.setMatrixAt(count++, matrix);
    }
    this.walls.count = count;
    this.walls.instanceMatrix.needsUpdate = true;
    this.draw();
  }

  setReal(isShown: boolean) {
    this.real.visible = isShown;
    this.draw();
  }

  setBuilding(isBuilding: boolean) {
    this.isBuilding = isBuilding;
    this.controls.enabled = !isBuilding;
    const { style } = this.renderer.domElement;
    style.cursor = isBuilding ? 'crosshair' : 'grab';
    // While looking, a finger can still scroll the page up and down.
    style.touchAction = isBuilding ? 'none' : 'pan-y';
  }

  setSpot(cell: number | null, text: string) {
    this.spot = cell;
    this.pin.textContent = text;
    this.draw();
  }

  zoom(by: number) {
    this.zoomed = Math.min(Math.max(this.zoomed * by, 1), 5);
    this.controls.enablePan = this.zoomed > 1;
    this.fit();
  }

  /** Moves the camera so that the whole slab is in view. */
  private readonly fit = () => {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (w === 0 || h === 0) return;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const { width, height } = this.land;
    const top = this.tall(Math.max(...this.edges()));
    const away = this.camera.position.clone().sub(this.controls.target).normalize();
    if (this.zoomed === 1) this.controls.target.set(0, 0, 0);
    let near = 1;
    let far = 4000;
    const corner = new Vector3();
    for (let i = 0; i < 24; i++) {
      const middle = (near + far) / 2;
      this.camera.position.copy(away).multiplyScalar(middle);
      this.camera.lookAt(0, 0, 0);
      this.camera.updateMatrixWorld();
      const isInside = [-1, 1].every((x) =>
        [-1, 1].every((z) =>
          [-width * 0.035, top].every((y) => {
            corner.set((x * width) / 2, y, (z * height) / 2).project(this.camera);
            return Math.abs(corner.x) < 0.98 && Math.abs(corner.y) < 0.97 && corner.z < 1;
          }),
        ),
      );
      if (isInside) far = middle;
      else near = middle;
    }
    this.camera.position
      .copy(away)
      .multiplyScalar(far / this.zoomed)
      .add(this.controls.target);
    this.controls.update();
    this.draw();
  };

  private edges(): number[] {
    const { width, height, ground } = this.land;
    return [0, width - 1, (height - 1) * width, height * width - 1].map((i) => ground[i] as number);
  }

  /** The cell under the pointer, with fractions. */
  private under({ clientX, clientY }: PointerEvent): [number, number] | null {
    const box = this.renderer.domElement.getBoundingClientRect();
    const pointer = new Vector2(
      ((clientX - box.left) / box.width) * 2 - 1,
      1 - ((clientY - box.top) / box.height) * 2,
    );
    const caster = new Raycaster();
    caster.setFromCamera(pointer, this.camera);
    const { origin, direction } = caster.ray;
    if (direction.y >= 0) return null;
    const { width, height, ground } = this.land;
    let tall = 0;
    let x = 0;
    let y = 0;
    // The land is almost flat, so a few corrections find where the ray meets it.
    for (let i = 0; i < 6; i++) {
      const length = (tall - origin.y) / direction.y;
      x = origin.x + direction.x * length + width / 2;
      y = origin.z + direction.z * length + height / 2;
      if (x < 0 || y < 0 || x >= width || y >= height) return null;
      tall = this.tall(ground[Math.floor(y) * width + Math.floor(x)] as number);
    }
    return [x, y];
  }

  private from: [number, number] | null = null;

  private readonly press = (event: PointerEvent) => {
    if (event.button !== 0) return;
    this.from = [event.clientX, event.clientY];
    const cell = this.isBuilding && this.under(event);
    if (!cell) return;
    this.renderer.domElement.setPointerCapture(event.pointerId);
    this.line = [cell];
  };

  private readonly drag = (event: PointerEvent) => {
    if (!this.line) return;
    const cell = this.under(event);
    const last = this.line.at(-1);
    if (!cell || !last || Math.hypot(cell[0] - last[0], cell[1] - last[1]) < 1.5) return;
    this.line.push(cell);
    this.showWalls();
  };

  private readonly release = (event: PointerEvent) => {
    const [x, y] = this.from ?? [Number.NaN, Number.NaN];
    const isClick = Math.hypot(event.clientX - x, event.clientY - y) < 6;
    const { line } = this;
    this.cancel();
    if (line && line.length > 1) this.events.onWall({ points: line });
    if (!this.isBuilding && isClick) {
      const cell = this.under(event);
      if (cell) this.events.onAsk(Math.floor(cell[1]) * this.land.width + Math.floor(cell[0]));
    }
  };

  private readonly cancel = () => {
    this.from = null;
    this.line = null;
    this.showWalls();
  };

  private readonly draw = () => {
    if (this.isAsked) return;
    this.isAsked = true;
    requestAnimationFrame(() => {
      this.isAsked = false;
      this.renderer.render(this.scene, this.camera);
      this.placeLabels();
    });
  };

  private placeLabels() {
    const { clientWidth, clientHeight } = this.container;
    const taken: { x: number; y: number; width: number }[] = [];
    const put = (element: HTMLElement, place: Vector3) => {
      const { x, y } = place.clone().project(this.camera);
      const left = ((x + 1) / 2) * clientWidth;
      const top = ((1 - y) / 2) * clientHeight;
      const width = element.textContent.length * 8 + 16;
      const isFree = taken.every(
        (other) =>
          Math.abs(other.x - left) > (other.width + width) / 2 || Math.abs(other.y - top) > 24,
      );
      element.hidden = !isFree || left < 0 || top < 0 || left > clientWidth || top > clientHeight;
      if (element.hidden) return;
      taken.push({ x: left, y: top, width });
      element.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
    };
    if (this.spot === null) this.pin.hidden = true;
    else {
      const { width } = this.land;
      put(this.pin, this.place(Math.floor(this.spot / width), this.spot % width));
    }
    for (const { element, place } of this.labels) put(element, place);
  }

  dispose() {
    this.watcher.disconnect();
    this.controls.dispose();
    this.scene.traverse((thing) => {
      if (!(thing instanceof Mesh)) return;
      thing.geometry.dispose();
      thing.material.map?.dispose();
      thing.material.dispose();
    });
    this.renderer.dispose();
    this.container.replaceChildren();
  }
}
