import type { Backdrop, Batch } from './batch';
import { ADVANCE } from './layout';
import type { Viewport } from './types';

export const FONT = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';

const SPRITES_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 corner;
layout(location=1) in vec4 place;  // x, y, кегль, ячейка атласа
layout(location=2) in vec4 color;
layout(location=3) in float glow;
layout(location=4) in vec4 axes;
uniform vec2 view;
uniform float glowPass;
out vec2 uv;
out vec4 tint;
void main() {
  vec2 p = place.xy + place.z * .625 * (corner.x * axes.xy + corner.y * axes.zw);
  gl_Position = vec4(p.x / view.x * 2. - 1., 1. - p.y / view.y * 2., 0., 1.);
  uv = (vec2(mod(place.w, 16.), floor(place.w / 16.)) + corner * .5 + .5) / 16.;
  tint = glowPass > 0. ? vec4(color.rgb, color.a * glow) : color;
}`;
const SPRITES_FS = `#version 300 es
precision mediump float;
in vec2 uv;
in vec4 tint;
uniform sampler2D atlas;
out vec4 o;
void main() { float a = texture(atlas, uv).r * tint.a; o = vec4(tint.rgb * a, a); }`;
const SCREEN_VS = `#version 300 es
out vec2 uv;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); uv = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
const BLUR_FS = `#version 300 es
precision mediump float;
in vec2 uv;
uniform sampler2D image;
uniform vec2 step1;
out vec4 o;
void main() {
  vec3 s = texture(image, uv).rgb * .2;
  for (int i = 1; i < 5; i++) {
    float w = .19 * exp(-float(i * i) / 8.);
    s += (texture(image, uv + step1 * float(i)).rgb + texture(image, uv - step1 * float(i)).rgb) * w;
  }
  o = vec4(s, 1.);
}`;
const GLOW_FS = `#version 300 es
precision mediump float;
in vec2 uv;
uniform sampler2D image;
out vec4 o;
void main() { o = vec4(texture(image, uv).rgb * 1.3, 0.); }`;

const UNDER_FS = `#version 300 es
precision mediump float;
in vec2 uv;
uniform sampler2D image;
uniform vec2 scale;
out vec4 o;
void main() { o = texture(image, vec2(uv.x, 1. - uv.y) * scale); }`;

const CELL = 64; // ячейка атласа, пиксели
const FLOATS = 13;
interface Target { texture: WebGLTexture; frame: WebGLFramebuffer; w: number; h: number }

/** Рисует Batch через WebGL2: все знаки одним вызовом, затем свечение поверх. */
export class Renderer {
  static create(canvas: HTMLCanvasElement, onRestore: () => void = () => {}): Renderer | null {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });
    if (!gl) return null;
    try { return new Renderer(canvas, gl, onRestore); } catch (e) { console.error(e); return null; }
  }

  private atlasCanvas = document.createElement('canvas');
  private pen: CanvasRenderingContext2D;
  private slots = new Map<string, number>();
  private stale = true;
  private view = { width: 1, height: 1 };
  private data = new Float32Array(0);
  private lost = false;
  private sprites!: WebGLProgram;
  private blur!: WebGLProgram;
  private glow!: WebGLProgram;
  private under!: WebGLProgram;
  private underlay!: WebGLTexture;
  private spriteVao!: WebGLVertexArrayObject;
  private screenVao!: WebGLVertexArrayObject;
  private instances!: WebGLBuffer;
  private atlas!: WebGLTexture;
  private a!: Target;
  private b!: Target;
  private capacity = 0;

  private constructor(private canvas: HTMLCanvasElement, private gl: WebGL2RenderingContext, private onRestore: () => void) {
    this.atlasCanvas.width = this.atlasCanvas.height = CELL * 16;
    this.pen = this.atlasCanvas.getContext('2d', { willReadFrequently: true })!;
    this.resetAtlas();
    this.build();
    canvas.addEventListener('webglcontextlost', this.lose);
    canvas.addEventListener('webglcontextrestored', this.restore);
  }

  /** Забыть нарисованные знаки: например, догрузился шрифт. */
  resetAtlas(): void {
    this.slots.clear();
    this.pen.fillStyle = '#000';
    this.pen.fillRect(0, 0, this.atlasCanvas.width, this.atlasCanvas.height);
    this.stale = true;
  }

  resize(v: Viewport, dpr: number): void {
    this.view = { width: v.width, height: v.height };
    this.canvas.width = Math.max(1, Math.round(v.width * dpr));
    this.canvas.height = Math.max(1, Math.round(v.height * dpr));
    if (!this.lost) this.sizeTargets();
  }

  draw(batch: Batch): void {
    if (this.lost) return;
    const { gl } = this, n = batch.count;
    this.fill(batch);
    this.upload(n);

    const backdrop = (d: Backdrop) => {
      gl.useProgram(this.under);
      gl.bindVertexArray(this.screenVao);
      gl.bindTexture(gl.TEXTURE_2D, this.underlay);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, d.cols, d.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, d.data);
      gl.uniform2f(gl.getUniformLocation(this.under, 'scale'), this.view.width / (d.cols * d.cellW), this.view.height / (d.rows * d.cellH));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const spritesTo = (frame: WebGLFramebuffer | null, w: number, h: number, glowPass: boolean) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.viewport(0, 0, w, h);
      if (glowPass) gl.clearColor(0, 0, 0, 1); else gl.clearColor(0.016, 0.024, 0.043, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (!glowPass && batch.backdrop) backdrop(batch.backdrop);
      gl.useProgram(this.sprites);
      gl.uniform2f(gl.getUniformLocation(this.sprites, 'view'), this.view.width, this.view.height);
      gl.uniform1f(gl.getUniformLocation(this.sprites, 'glowPass'), glowPass ? 1 : 0);
      gl.bindTexture(gl.TEXTURE_2D, this.atlas);
      gl.bindVertexArray(this.spriteVao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    };
    const screen = (program: WebGLProgram, from: Target) => {
      gl.useProgram(program);
      gl.bindVertexArray(this.screenVao);
      gl.bindTexture(gl.TEXTURE_2D, from.texture);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const blur = (from: Target, to: Target, x: number, y: number) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame);
      gl.viewport(0, 0, to.w, to.h);
      gl.useProgram(this.blur);
      gl.uniform2f(gl.getUniformLocation(this.blur, 'step1'), x / to.w, y / to.h);
      screen(this.blur, from);
    };

    spritesTo(this.a.frame, this.a.w, this.a.h, true);
    gl.disable(gl.BLEND);
    blur(this.a, this.b, 1, 0); blur(this.b, this.a, 0, 1);
    blur(this.a, this.b, 2, 0); blur(this.b, this.a, 0, 2);
    spritesTo(null, this.canvas.width, this.canvas.height, false);
    gl.blendFunc(gl.ONE, gl.ONE);
    screen(this.glow, this.a);
  }

  dispose(): void {
    this.canvas.removeEventListener('webglcontextlost', this.lose);
    this.canvas.removeEventListener('webglcontextrestored', this.restore);
    this.lost = true;
  }

  private lose = (e: Event) => { e.preventDefault(); this.lost = true; };
  private restore = () => { this.lost = false; this.capacity = 0; this.stale = true; this.build(); this.sizeTargets(); this.onRestore(); };

  private slot(ch: string): number {
    const known = this.slots.get(ch);
    if (known !== undefined) return known;
    const i = this.slots.size, { pen } = this;
    this.slots.set(ch, i);
    pen.save();
    pen.beginPath();
    pen.rect((i % 16) * CELL + 1, (i >> 4) * CELL + 1, CELL - 2, CELL - 2);
    pen.clip();
    pen.fillStyle = '#fff';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.font = `700 ${CELL / 1.25}px ${FONT}`;
    const x = ((i % 16) + 0.5) * CELL, y = ((i >> 4) + 0.52) * CELL;
    // Знак из запасного шрифта может быть шире: ужимаем до ширины моноширинного.
    pen.fillText(ch, x, y, (CELL / 1.25) * (ADVANCE + 0.05));
    pen.restore();
    this.stale = true;
    return i;
  }

  private fill(batch: Batch): void {
    if (this.data.length < batch.count * FLOATS) this.data = new Float32Array(batch.x.length * FLOATS);
    // Атлас вмещает 256 знаков; если за время правок накопилось больше, начинаем заново.
    if (new Set([...this.slots.keys(), ...batch.chars]).size > 256) this.resetAtlas();
    const used = new Map<number, number>(), { data } = this;
    for (let i = 0, o = 0; i < batch.count; i++, o += FLOATS) {
      const id = batch.glyph[i]!;
      let slot = used.get(id);
      if (slot === undefined) { slot = Math.min(255, this.slot(batch.chars[id]!)); used.set(id, slot); }
      data[o] = batch.x[i]!; data[o + 1] = batch.y[i]!; data[o + 2] = batch.size[i]!; data[o + 3] = slot;
      data[o + 4] = batch.r[i]!; data[o + 5] = batch.g[i]!; data[o + 6] = batch.b[i]!; data[o + 7] = batch.alpha[i]!;
      data[o + 8] = batch.glow[i]!;
      data[o + 9] = batch.ax[i]!; data[o + 10] = batch.ay[i]!; data[o + 11] = batch.bx[i]!; data[o + 12] = batch.by[i]!;
    }
  }

  private upload(count: number): void {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0);
    if (this.stale) {
      gl.bindTexture(gl.TEXTURE_2D, this.atlas);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, this.atlasCanvas);
      gl.generateMipmap(gl.TEXTURE_2D);
      this.stale = false;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
    if (count > this.capacity) {
      this.capacity = this.data.length / FLOATS;
      gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, count * FLOATS);
  }

  private build(): void {
    const { gl } = this;
    const program = (vs: string, fs: string) => {
      const p = gl.createProgram()!;
      for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, source);
        gl.compileShader(s);
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? 'shader');
      return p;
    };
    this.sprites = program(SPRITES_VS, SPRITES_FS);
    this.blur = program(SCREEN_VS, BLUR_FS);
    this.glow = program(SCREEN_VS, GLOW_FS);
    this.under = program(SCREEN_VS, UNDER_FS);
    this.underlay = this.texture(gl.LINEAR);
    this.screenVao = gl.createVertexArray()!;
    this.spriteVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.spriteVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.instances = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
    [[1, 4, 0], [2, 4, 16], [3, 1, 32], [4, 4, 36]].forEach(([index, size, offset]) => {
      gl.enableVertexAttribArray(index!);
      gl.vertexAttribPointer(index!, size!, gl.FLOAT, false, FLOATS * 4, offset!);
      gl.vertexAttribDivisor(index!, 1);
    });
    gl.bindVertexArray(null);
    this.atlas = this.texture(gl.LINEAR_MIPMAP_LINEAR);
    const target = (): Target => ({ texture: this.texture(gl.LINEAR), frame: gl.createFramebuffer()!, w: 1, h: 1 });
    this.a = target();
    this.b = target();
  }

  private texture(min: number): WebGLTexture {
    const { gl } = this, t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  private sizeTargets(): void {
    const { gl } = this;
    for (const t of [this.a, this.b]) {
      t.w = Math.max(1, this.canvas.width >> 2);
      t.h = Math.max(1, this.canvas.height >> 2);
      gl.bindTexture(gl.TEXTURE_2D, t.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, t.w, t.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.texture, 0);
    }
  }
}
