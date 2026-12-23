/** Utilitários comuns aos desenhos em WebGL. */

/** Quem pede menos movimento vê tudo parado. */
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

export type Uniforms = (name: string) => WebGLUniformLocation | null;

/** Cores do metal: prateado normal e o espectro reservado aos aparelhos desconhecidos. */
export const ENV = `
vec3 spectrum(float x){return .5+.5*cos(6.2832*(x+vec3(0.,.17,.40)));}
vec3 metal(vec3 n,float col,float dark){
 float u=n.x*.9+n.y*1.25;
 float s=smoothstep(-.75,.95,sin(u*4.6+.9));
 float g=pow(max(0.,dot(n,normalize(vec3(-.35,.55,.76)))),26.);
 vec3 lite=mix(vec3(.50,.52,.55),vec3(.93,.94,.95),s)+g*.35;
 vec3 deep=mix(vec3(0.),vec3(.62,.65,.69),pow(s,3.5))+g*.9;
 vec3 b=mix(lite,deep,dark);
 vec3 sp=mix(vec3(1.),spectrum(u*.34+.93),.74);
 vec3 lc=sp*(.34+.86*s)+g*.5;
 return mix(b*mix(vec3(1.),.88+.24*sp,.45),lc,col);
}`;

/** Compila um fragment shader que cobre o canvas inteiro. */
export function fullscreenProgram(gl: WebGLRenderingContext, fragment: string): Uniforms {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw new Error(gl.getShaderInfoLog(shader) ?? 'shader');
    return shader;
  };
  const program = gl.createProgram()!;
  gl.attachShader(
    program,
    compile(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'),
  );
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, 'precision highp float;' + ENV + fragment));
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const cache = new Map<string, WebGLUniformLocation | null>();
  return (name) => {
    if (!cache.has(name)) cache.set(name, gl.getUniformLocation(program, name));
    return cache.get(name)!;
  };
}

/** Chama `frame` em cada fotograma enquanto o elemento está à vista. Devolve a função que para tudo. */
export function whileVisible(el: Element, frame: (now: number) => void): () => void {
  let visible = false;
  let raf = 0;
  const tick = (now: number) => {
    raf = 0;
    frame(now);
    if (visible && !still) raf = requestAnimationFrame(tick);
  };
  const observer = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible && !raf) raf = requestAnimationFrame(tick);
  });
  observer.observe(el);
  return () => {
    visible = false;
    observer.disconnect();
    cancelAnimationFrame(raf);
  };
}
