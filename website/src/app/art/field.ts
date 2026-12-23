import { fullscreenProgram, still, whileVisible, type Uniforms } from './gl';

export interface Source {
  /** Posição de 0 a 1, a partir do canto superior esquerdo. */
  x: number;
  y: number;
  /** Força das ondas. */
  amp: number;
  /** Quanta cor espalha. */
  col?: number;
}

const FRAGMENT = `uniform vec2 R;uniform float T,D;uniform vec4 S[8];uniform vec3 P,W;uniform vec4 C;
float H(vec2 p){
 float h=.050*sin(p.x*2.6+p.y*1.7+T*.22)+.040*sin(p.y*4.1-p.x*2.2-T*.17)+.022*sin(p.x*6.3+3.*sin(p.y*2.1+T*.12));
 for(int i=0;i<8;i++){vec4 s=S[i];float d=length(p-s.xy);float k=62.+float(i)*4.;h+=s.z*.0105*sin(d*k-T*1.5)*exp(-d*3.6)*smoothstep(0.,.03,d);h-=s.z*.018*exp(-d*d*900.);}
 float q=length(p-P.xy);h+=P.z*.006*sin(q*60.-T*5.)*exp(-q*9.);
 if(W.z>=0.){float w=length(p-W.xy)-W.z;h+=.030*exp(-w*w*160.)*cos(w*30.);}
 return h;}
void main(){vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R.y;float e=.0022;
 float h=H(p);vec2 g=vec2(H(p+vec2(e,0.))-h,H(p+vec2(0.,e))-h)/e;
 vec2 c=(p-C.xy)/max(C.zw,vec2(.001));float calm=C.z>0.?smoothstep(1.,.35,length(c)):0.;
 g*=1.-.85*calm;
 vec3 n=normalize(vec3(-g*vec2(1.15,1.15),1.));
 float col=0.;for(int i=0;i<8;i++){vec4 s=S[i];float d=length(p-s.xy);col+=s.w*1.25*exp(-d*d*11.);}
 float l=dot(g,normalize(vec2(.55,.83)))*1.5;float l2=dot(g,normalize(vec2(-.8,.6)))*1.5;l=l/(1.+abs(l)*.55);
 float sp1=pow(clamp(.5+l*.62,0.,1.),7.),sp2=pow(clamp(.5+l2*.55,0.,1.),9.);
 vec3 lite=vec3(.80,.815,.83)+vec3(l*.34)+sp1*.30;lite=mix(lite,vec3(.30,.32,.35),clamp(-l-.55,0.,1.)*1.1);
 vec3 deep=vec3(.012)+vec3(.80,.84,.90)*(sp1*2.6+sp2*1.7)+.05*max(l,0.);
 float w=length(g);vec3 spc=spectrum(h*7.+l*.42+.1);
 vec3 cl=mix(mix(vec3(.93),spc,.86)+sp1*.35-.10*max(-l,0.),spc*(.10+1.25*smoothstep(.05,.9,w))+sp1*.8,D);
 vec3 m=mix(mix(lite,deep,D),cl,clamp(col,0.,1.));m=mix(m,mix(vec3(.90,.91,.92),vec3(0.),D),calm*.5);
 float r=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5);gl_FragColor=vec4(m+(r-.5)*.022,1.);}`;

/** Superfície de metal líquido com ondas. O texto pode ficar por cima da zona calma. */
export class Field {
  private readonly gl: WebGLRenderingContext | null;
  private readonly u?: Uniforms;
  private pointer: [number, number, number] = [-9, -9, 0];
  private time = 40;
  private last = 0;
  private readonly stop?: () => void;
  private readonly resize?: ResizeObserver;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly sources: Source[],
    /** Centro e raio (0 a 1) da zona sem ondas. */
    private readonly calm: [number, number, number, number],
  ) {
    this.gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
    if (!this.gl) return;
    this.u = fullscreenProgram(this.gl, FRAGMENT);
    this.resize = new ResizeObserver(() => {
      const ratio = Math.min(devicePixelRatio || 1, 1.5);
      const box = canvas.getBoundingClientRect();
      if (!box.width) return;
      canvas.width = box.width * ratio;
      canvas.height = box.height * ratio;
      this.draw();
    });
    this.resize.observe(canvas);
    this.stop = whileVisible(canvas, (now) => {
      const dt = Math.min(0.05, this.last ? (now - this.last) / 1e3 : 0);
      this.last = now;
      if (!still) this.time += dt;
      this.pointer[2] *= 0.96;
      this.draw();
    });
  }

  /** O ponteiro agita a superfície. */
  move(x: number, y: number): void {
    this.pointer = [(x * this.canvas.width) / this.canvas.height, y, 1];
  }

  dispose(): void {
    this.stop?.();
    this.resize?.disconnect();
    this.gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }

  private draw(): void {
    const { gl, u, canvas } = this;
    if (!gl || !u || !canvas.width) return;
    const aspect = canvas.width / canvas.height;
    const sources = new Float32Array(32);
    this.sources.forEach((s, i) => sources.set([s.x * aspect, s.y, s.amp, s.col ?? 0], i * 4));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u('R'), canvas.width, canvas.height);
    gl.uniform1f(u('T'), this.time);
    gl.uniform1f(u('D'), 0);
    gl.uniform4fv(u('S'), sources);
    gl.uniform3fv(u('P'), this.pointer);
    gl.uniform3f(u('W'), 0, 0, -1);
    const [cx, cy, rx, ry] = this.calm;
    gl.uniform4f(u('C'), cx * aspect, cy, rx * aspect, ry);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
