import { fullscreenProgram, type Uniforms } from './gl';

/** Impressão digital: o mesmo texto (um MAC, um nome) dá sempre o mesmo desenho. */
export interface FigureOptions {
  px: number;
  dark: boolean;
  /** 0 prateado, 1 com cor. */
  col?: number;
  /** Tempo em segundos, para animar. */
  time?: number;
  /** Desenho plano, para tamanhos pequenos. */
  flat?: boolean;
}

const FRAGMENT = `uniform float N,T,D,K,F,B,L;uniform vec4 A,Q;uniform vec3 I;
float hs(float x){return fract(sin(x*91.7)*4373.3);}
float V(vec2 p){float r=length(p),t=atan(p.y,p.x),z=smoothstep(.02,.34,r);
 return cos(A.x*r-Q.x+.35*sin(T*.6))+z*A.y*cos(K*t+.10*sin(T*.4))*sin(A.z*r+.3*sin(T*.5))+z*Q.z*cos(2.*K*t+Q.y)*cos(A.w*r-.2*T);}
vec2 br(vec2 p){if(B<=0.)return p;float a=.5;p=mat2(cos(a),-sin(a),sin(a),cos(a))*p;float b=floor(p.y*6.5+.5);p.x+=B*(hs(b)-.5)*.62*(1.+.18*sin(T*.9+b));p=mat2(cos(a),sin(a),-sin(a),cos(a))*p;return p;}
float ht(vec2 p){float v=V(p);return exp(-v*v*L);}
void main(){vec2 p=(gl_FragCoord.xy/N*2.-1.)*1.03;p=br(p);float r=length(p),e=2.2/N;
 float h=ht(p);float edge=smoothstep(1.,1.-max(.02,2.5/N),r);
 if(F>.5){float a=smoothstep(.36,.62,h)*edge;vec3 c=mix(I,mix(spectrum(p.x*.45+p.y*.4+.1)*.8,spectrum(p.x*.45+p.y*.4+.1)*.75+.25,D),D<0.?0.:A.y*0.+Q.w);gl_FragColor=vec4(c*a,a);return;}
 vec2 g=vec2(ht(p+vec2(e,0.))-h,ht(p+vec2(0.,e))-h)/e;
 vec3 n=normalize(vec3(-g*.21,1.));
 vec3 c=metal(vec3(n.x,n.y+p.y*.22+.10,n.z),Q.w,D);c=mix(c,c*1.25+.10,D*(1.-Q.w));float a=smoothstep(.22,.34,h)*edge;gl_FragColor=vec4(c*a,a);}`;

let shared: { canvas: HTMLCanvasElement; gl: WebGLRenderingContext; u: Uniforms } | undefined;

function random(text: string): () => number {
  let h = 2166136261;
  for (const c of text) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

function shape(text: string) {
  const r = random(text);
  r();
  return {
    k: 3 + Math.floor(r() * 7),
    a: 7 + r() * 9,
    b: 0.75 + r() * 0.75,
    c: 4 + r() * 8,
    d: 6 + r() * 10,
    p: r() * 6.28,
    q: r() * 6.28,
    m: 0.35 + r() * 0.6,
  };
}

export function drawFigure(target: HTMLCanvasElement, key: string, o: FigureOptions): void {
  const { px } = o;
  if (!px) return;
  if (target.width !== px || target.height !== px) target.width = target.height = px;
  if (!shared) {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
    });
    if (!gl) return;
    shared = { canvas, gl, u: fullscreenProgram(gl, FRAGMENT) };
  }
  const { canvas, gl, u } = shared;
  const s = shape(key);
  if (canvas.width !== px || canvas.height !== px) canvas.width = canvas.height = px;
  gl.viewport(0, 0, px, px);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform1f(u('N'), px);
  gl.uniform1f(u('T'), o.time ?? 0);
  gl.uniform1f(u('D'), o.dark ? 1 : 0);
  gl.uniform1f(u('K'), s.k);
  gl.uniform1f(u('F'), o.flat ? 1 : 0);
  gl.uniform1f(u('B'), 0);
  gl.uniform1f(u('L'), 1.5);
  const q = o.flat ? 0.62 : 1;
  gl.uniform4f(u('A'), s.a * q, s.b, s.c * q, s.d * q);
  gl.uniform4f(u('Q'), s.p, s.q, s.m * (o.flat ? 0.5 : 1), o.col ?? 0);
  const ink = o.dark ? 1 : 0.02;
  gl.uniform3f(u('I'), ink, ink, ink);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const ctx = target.getContext('2d')!;
  ctx.clearRect(0, 0, px, px);
  ctx.drawImage(canvas, 0, 0);
}
