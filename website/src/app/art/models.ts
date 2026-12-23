import * as THREE from 'three';
import type { DeviceId } from '../demo/devices';

/** Aparelhos em 3D cromado, o estúdio que refletem e o chão de metal líquido. */
export interface DeviceModel {
  group: THREE.Group;
  /** 0 prateado, 1 com cor (desconhecido). */
  color: { value: number };
  led: THREE.MeshBasicMaterial;
  /** Meia largura e meia profundidade da base, para a sombra e o nome. */
  foot: [number, number];
  scale: number;
}

export function rounded(w: number, h: number, r: number) {
  const s = new THREE.Shape(),
    x = -w / 2,
    y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
// caixa arredondada: largura x, altura y, espessura z
export function slab(w: number, h: number, d: number, r = 0.08, b = 0.03) {
  b = Math.min(b, d / 2 - 0.001);
  const g = new THREE.ExtrudeGeometry(rounded(w - 2 * b, h - 2 * b, Math.max(0.01, r - b)), {
    depth: d - 2 * b,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 5,
    curveSegments: 10,
  });
  g.translate(0, 0, -(d - 2 * b) / 2);
  return g;
}
function tex(w: number, h: number, f: (x: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 8;
  return t;
}
const uiTex = () =>
  tex(640, 400, (x, w, h) => {
    x.fillStyle = '#08090a';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#fff';
    x.font = '600 40px "Mona Sans Variable",sans-serif';
    x.fillText('Nodar', 34, 66);
    for (let i = 0; i < 5; i++) {
      const y = 104 + i * 56;
      if (!i) {
        x.fillStyle = '#2a2d31';
        x.beginPath();
        x.roundRect(22, y - 8, 330, 50, 12);
        x.fill();
      }
      const g = x.createLinearGradient(34, y, 68, y + 34);
      ['#ffd36b', '#6aa2ff', '#a67bff'].forEach((c, k) => g.addColorStop(k / 2, i ? '#d5d8dc' : c));
      x.fillStyle = g;
      x.beginPath();
      x.arc(52, y + 17, 16, 0, 7);
      x.fill();
      x.fillStyle = '#fff';
      x.fillRect(84, y + 6, [170, 120, 200, 140, 180][i], 9);
      x.fillStyle = '#7d8288';
      x.fillRect(84, y + 22, [110, 150, 90, 120, 100][i], 7);
    }
    for (let i = 6; i > 0; i--) {
      x.strokeStyle = `rgba(255,255,255,${0.9 - i * 0.12})`;
      x.lineWidth = 5;
      x.beginPath();
      x.arc(500, 210, i * 21, 0, 7);
      x.stroke();
    }
    x.fillStyle = '#fff';
    x.beginPath();
    x.arc(500, 210, 9, 0, 7);
    x.fill();
  });
const tvTex = () =>
  tex(800, 460, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#dfe3e8');
    g.addColorStop(0.58, '#9aa1aa');
    g.addColorStop(0.59, '#4c5259');
    g.addColorStop(1, '#14161a');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#fff';
    x.beginPath();
    x.arc(530, 235, 66, Math.PI, 0);
    x.fill();
    x.fillStyle = '#5b616a';
    x.beginPath();
    x.moveTo(0, 270);
    x.lineTo(150, 130);
    x.lineTo(250, 215);
    x.lineTo(340, 110);
    x.lineTo(500, 270);
    x.fill();
    x.fillStyle = '#fff';
    [0, 1, 2, 3].forEach((i) => x.fillRect(530 - 60 + i * 12, 292 + i * 26, 120 - i * 24, 6));
  });
let UI: THREE.Texture | undefined, TV: THREE.Texture | undefined;
/** Os materiais de um aparelho e a função que lhe junta peças. Também serve as imagens da app (tools/DeviceRenders). */
export function kit() {
  const g = new THREE.Group(),
    u = { uCol: { value: 0 } };
  const body = new THREE.MeshStandardMaterial({ color: 0xe9ebee, metalness: 1, roughness: 0.07 });
  body.onBeforeCompile = (s) => {
    s.uniforms['uCol'] = u.uCol;
    s.vertexShader =
      'varying vec3 vO;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvO=(modelMatrix*vec4(position,0.)).xyz+position*.3;',
      );
    s.fragmentShader =
      'uniform float uCol;varying vec3 vO;\n' +
      s.fragmentShader
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
{vec3 o=vO*2.1;vec3 k=vec3(sin(o.y*1.9+1.6*sin(o.x*1.3+o.z)),sin(o.x*1.7+1.8*sin(o.y*1.2-o.z*.8)+1.),sin(o.z*2.1+o.x*1.4+1.3*sin(o.y*1.6)));normal=normalize(normal+k*.17);}`,
        )
        .replace(
          '#include <output_fragment>',
          `{vec3 q=normalize(normal);float f=q.x*.55+q.y*.62+dot(normalize(vViewPosition),q)*.5+vViewPosition.y*.10+vViewPosition.x*.07;vec3 sp=.5+.5*cos(6.2832*(f*1.05+.62+vec3(0.,.17,.40)));float L=dot(outgoingLight,vec3(.3,.5,.2));outgoingLight=mix(outgoingLight,mix(vec3(1.),sp,.86)*(.34+L*1.2),uCol);}
 #include <output_fragment>`,
        );
  };
  const satin = body.clone();
  satin.onBeforeCompile = body.onBeforeCompile;
  satin.color.set(0x9a9fa6);
  satin.roughness = 0.22;
  const blk = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, metalness: 0.55, roughness: 0.16 }),
    pap = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0,
      roughness: 0.8,
      emissive: 0x777777,
    }),
    led = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const add = (
    geo: THREE.BufferGeometry,
    m: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    rx = 0,
    ry = 0,
    rz = 0,
    p: THREE.Object3D = g,
  ) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    p.add(o);
    return o;
  };
  return { g, u, body, satin, blk, pap, led, add };
}

export function makeDevice(id: DeviceId): DeviceModel {
  const { g, u, body, satin, blk, pap, led, add } = kit();
  const glass = (
    t: THREE.Texture,
    w: number,
    h: number,
  ): [THREE.BufferGeometry, THREE.Material] => [
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: t, toneMapped: false }),
  ];
  let s = 1,
    foot: [number, number] = [0.8, 0.6];
  if (id === 'router') {
    add(slab(2.3, 1.35, 0.26, 0.3, 0.1), body, 0, 0.2, 0, -Math.PI / 2);
    add(slab(1.75, 0.8, 0.05, 0.2, 0.02), blk, 0, 0.345, 0.08, -Math.PI / 2);
    [-0.92, -0.32, 0.32, 0.92].forEach((x, i) => {
      const p = new THREE.Group();
      p.position.set(x, 0.24, -0.62);
      p.rotation.z = [0.2, 0.07, -0.07, -0.2][i];
      p.rotation.x = -0.08;
      g.add(p);
      add(new THREE.CylinderGeometry(0.1, 0.1, 0.24, 20), satin, 0, 0.03, 0, 0, 0, Math.PI / 2, p);
      add(slab(0.17, 1.55, 0.09, 0.08, 0.035), body, 0, 0.85, 0, 0, 0, 0, p);
    });
    for (let i = 0; i < 5; i++)
      add(new THREE.SphereGeometry(0.028, 10, 8), led, -0.32 + i * 0.16, 0.21, 0.685);
    foot = [1.2, 0.75];
  }
  if (id === 'laptop') {
    add(slab(2.2, 1.45, 0.09, 0.12, 0.035), body, 0, 0.07, 0, -Math.PI / 2);
    const k = new THREE.InstancedMesh(slab(0.125, 0.11, 0.03, 0.02, 0.008), blk, 52),
      m = new THREE.Matrix4();
    for (let i = 0; i < 52; i++) {
      m.makeRotationX(-Math.PI / 2);
      m.setPosition(-0.9 + (i % 13) * 0.15, 0.125, -0.42 + Math.floor(i / 13) * 0.15);
      k.setMatrixAt(i, m);
    }
    g.add(k);
    add(slab(0.72, 0.42, 0.012, 0.04, 0.005), satin, 0, 0.118, 0.44, -Math.PI / 2);
    const p = new THREE.Group();
    p.position.set(0, 0.1, -0.7);
    p.rotation.x = -0.3;
    g.add(p);
    add(slab(2.2, 1.42, 0.06, 0.1, 0.025), body, 0, 0.72, 0, 0, 0, 0, p);
    add(slab(2.12, 1.34, 0.012, 0.07, 0.005), blk, 0, 0.72, 0.031, 0, 0, 0, p);
    UI ??= uiTex();
    add(...glass(UI, 2.02, 1.24), 0, 0.72, 0.04, 0, 0, 0, p);
    foot = [1.12, 0.75];
  }
  if (id === 'tv') {
    add(slab(3, 1.76, 0.1, 0.06, 0.035), body, 0, 1.15, 0);
    add(slab(2.94, 1.7, 0.015, 0.04, 0.005), blk, 0, 1.15, 0.052);
    TV ??= tvTex();
    add(...glass(TV, 2.84, 1.6), 0, 1.16, 0.063);
    [-1, 1].forEach((x) => {
      add(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 14), body, x * 0.98, 0.14, 0.17, 1.12, 0, 0);
      add(
        new THREE.CylinderGeometry(0.03, 0.03, 0.72, 14),
        body,
        x * 0.98,
        0.14,
        -0.17,
        -1.12,
        0,
        0,
      );
    });
    foot = [1.4, 0.36];
  }
  if (id === 'phone') {
    const p = new THREE.Group();
    p.position.y = 1.12;
    g.add(p);
    add(slab(1.02, 2.1, 0.13, 0.2, 0.055), body, 0, 0, 0, 0, 0, 0, p);
    add(slab(0.5, 0.62, 0.06, 0.14, 0.025), satin, -0.2, 0.66, 0.075, 0, 0, 0, p);
    [
      [-0.31, 0.8],
      [-0.31, 0.53],
      [-0.08, 0.8],
    ].forEach(([x, y], i) => {
      if (i < 2) {
        add(
          new THREE.CylinderGeometry(0.105, 0.105, 0.06, 32),
          body,
          x,
          y,
          0.115,
          Math.PI / 2,
          0,
          0,
          p,
        );
        add(
          new THREE.CylinderGeometry(0.082, 0.082, 0.065, 32),
          blk,
          x,
          y,
          0.118,
          Math.PI / 2,
          0,
          0,
          p,
        );
        add(new THREE.SphereGeometry(0.03, 14, 10), satin, x + 0.02, y + 0.02, 0.145, 0, 0, 0, p);
      } else
        add(
          new THREE.CylinderGeometry(0.04, 0.04, 0.03, 20),
          led,
          x,
          y,
          0.105,
          Math.PI / 2,
          0,
          0,
          p,
        );
    });
    add(slab(0.03, 0.3, 0.05, 0.015, 0.01), satin, 0.52, 0.35, 0, 0, 0, 0, p);
    add(slab(0.03, 0.17, 0.05, 0.015, 0.01), satin, 0.52, 0.02, 0, 0, 0, 0, p);
    foot = [0.5, 0.16];
  }
  if (id === 'printer') {
    add(slab(1.8, 0.82, 1.25, 0.12, 0.06), body, 0, 0.45, 0);
    add(slab(1.7, 1.1, 0.07, 0.1, 0.03), satin, 0, 0.88, -0.02, -Math.PI / 2);
    add(slab(1.36, 0.3, 0.06, 0.05, 0.02), blk, 0, 0.42, 0.62);
    add(new THREE.BoxGeometry(1.12, 0.012, 0.75), pap, 0, 0.33, 0.82, 0.06);
    add(new THREE.BoxGeometry(1.12, 0.85, 0.012), pap, 0, 1.22, -0.5, -0.22);
    add(slab(0.52, 0.2, 0.03, 0.04, 0.01), blk, -0.5, 0.72, 0.625);
    add(new THREE.PlaneGeometry(0.3, 0.09), led, -0.5, 0.72, 0.645);
    add(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 20), led, 0.68, 0.72, 0.635, Math.PI / 2);
    foot = [0.95, 0.7];
  }
  if (id === 'nas') {
    add(slab(1.16, 1.55, 1.25, 0.1, 0.05), body, 0, 0.82, 0);
    add(slab(1.04, 1.42, 0.04, 0.06, 0.015), blk, 0, 0.82, 0.62);
    [-0.05, 0.33].forEach((x, i) => {
      const z = 0.665 + (i ? 0.0 : 0);
      add(slab(0.34, 1.24, 0.08, 0.04, 0.02), body, x, 0.82, z);
      for (let k = 0; k < 7; k++)
        add(new THREE.BoxGeometry(0.22, 0.026, 0.02), blk, x, 0.74 + k * 0.075, z + 0.035);
      add(slab(0.2, 0.09, 0.03, 0.02, 0.01), blk, x, 0.36, z + 0.04);
    });
    for (let i = 0; i < 3; i++)
      add(new THREE.SphereGeometry(0.03, 10, 8), led, -0.4, 1.35 - i * 0.13, 0.65);
    add(new THREE.TorusGeometry(0.06, 0.014, 10, 28), led, -0.4, 0.34, 0.65);
    foot = [0.62, 0.65];
  }
  if (id === 'homelab') {
    add(slab(1.7, 1.12, 0.06, 0.09, 0.02), satin, 0, 0.12, 0, -Math.PI / 2);
    [
      [0.62, -0.34],
      [0.62, 0],
    ].forEach(([x, z]) => {
      add(slab(0.46, 0.34, 0.28, 0.02, 0.01), body, x, 0.32, z, 0, Math.PI / 2);
      [0.25, 0.4].forEach((y) =>
        add(new THREE.BoxGeometry(0.02, 0.07, 0.2), blk, x + 0.14 + 0.09, y, z),
      );
    });
    add(slab(0.5, 0.3, 0.32, 0.02, 0.01), body, 0.6, 0.3, 0.37, 0, Math.PI / 2);
    add(new THREE.BoxGeometry(0.02, 0.17, 0.2), blk, 0.86, 0.3, 0.37);
    add(slab(0.36, 0.36, 0.07, 0.02, 0.01), body, -0.22, 0.19, -0.03, -Math.PI / 2);
    add(slab(0.24, 0.32, 0.05, 0.02, 0.008), blk, 0.16, 0.18, -0.03, -Math.PI / 2);
    for (let i = 0; i < 20; i++)
      add(
        new THREE.CylinderGeometry(0.013, 0.013, 0.16, 8),
        body,
        -0.72 + i * 0.052,
        0.22,
        i % 2 ? -0.44 : -0.49,
      );
    [
      [-0.55, 0.5],
      [-0.22, 0.5],
      [0.02, 0.5],
    ].forEach(([x, z]) => add(slab(0.2, 0.1, 0.14, 0.02, 0.01), body, x, 0.2, z));
    [
      [-0.77, -0.48],
      [-0.77, 0.48],
    ].forEach(([x, z]) =>
      add(new THREE.TorusGeometry(0.045, 0.014, 8, 20), body, x, 0.155, z, Math.PI / 2),
    );
    add(new THREE.SphereGeometry(0.025, 8, 8), led, -0.78, 0.17, 0.2);
    s = 1.05;
    foot = [0.9, 0.6];
  }
  if (id === 'ps5') {
    add(slab(0.42, 2.05, 0.95, 0.1, 0.05), blk, 0, 1.12, 0);
    const S = new THREE.Shape();
    S.moveTo(-0.56, 0.02);
    S.quadraticCurveTo(-0.66, 1.2, -0.6, 2.18);
    S.quadraticCurveTo(-0.2, 2.42, 0.62, 2.36);
    S.quadraticCurveTo(0.58, 1.2, 0.6, 0.06);
    S.quadraticCurveTo(0, -0.04, -0.56, 0.02);
    [-1, 1].forEach((k) => {
      const e = new THREE.ExtrudeGeometry(S, {
        depth: 0.05,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.025,
        bevelSegments: 4,
        steps: 1,
        curveSegments: 24,
      });
      const q = add(e, body, k * 0.25, 0, 0, 0, -Math.PI / 2, k * -0.055);
      q.position.x = k * 0.27 + 0.025;
    });
    add(new THREE.BoxGeometry(0.012, 1.7, 0.02), led, -0.2, 1.2, 0.49);
    add(new THREE.BoxGeometry(0.012, 1.7, 0.02), led, 0.2, 1.2, 0.49);
    add(new THREE.CylinderGeometry(0.45, 0.5, 0.07, 36), satin, 0, 0.035, 0);
    foot = [0.46, 0.6];
  }
  return { group: g, color: u.uCol, led, foot, scale: s };
}
export function studio(r: THREE.WebGLRenderer, dark: boolean): THREE.Texture {
  const s = new THREE.Scene(),
    b = (c: number, k: number) =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(c).multiplyScalar(k),
        side: THREE.DoubleSide,
      });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), b(dark ? 0x1a1c1f : 0x3b3f45, 1)));
  const box = (x: number, y: number, z: number, w: number, h: number, k: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), b(0xffffff, k));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  box(-3, 10, 3, 9, 5, dark ? 3.4 : 4);
  box(10, 3, 5, 3, 13, dark ? 3 : 3.2);
  box(-11, 2, 2, 2.5, 12, 2.2);
  box(3, 2, 12, 14, 1.6, 1.8);
  box(-4, 5, -11, 16, 2.5, 2.4);
  box(0, -9, 0, 9, 9, dark ? 0.15 : 0.8);
  box(-7, 5, 8, 3, 9, 2.6);
  box(7, -2, 8, 5, 2, 1.6);
  box(12, 1, -3, 5, 9, 1.5);
  box(-12, -1, -5, 6, 5, 1.3);
  box(-1, -3, 12, 9, 2.4, 1.1);
  const p = new THREE.PMREMGenerator(r),
    t = p.fromScene(s, 0.015).texture;
  p.dispose();
  return t;
}
export const FLOOR = {
  vertexShader:
    'varying vec2 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xz;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader: `
precision highp float;varying vec2 w;uniform float T,D,W,A;uniform vec4 S[8];uniform vec4 F[8];uniform vec3 B;
vec3 spectrum(float x){return .5+.5*cos(6.2832*(x+vec3(0.,.17,.40)));}
float H(vec2 p){float h=.10*sin(p.x*.42+p.y*.31+T*.25)+.07*sin(p.y*.62-p.x*.33-T*.2);
 float d=length(p-S[0].xy);h+=S[0].z*.052*sin(d*6.6-T*2.6)*exp(-d*.17)*smoothstep(.9,1.8,d);
 for(int i=1;i<8;i++){vec4 s=S[i];float e=length(p-s.xy);h+=s.z*.020*sin(e*10.-T*2.2)*exp(-e*1.05)*smoothstep(.3,.8,e);}
 if(W>=0.){float q=d-W;h+=.17*exp(-q*q*2.6)*cos(q*4.);}
 return h;}
void main(){float e=.02;float h=H(w);vec2 g=vec2(H(w+vec2(e,0.))-h,H(w+vec2(0.,e))-h)/e;float r=length(w-S[0].xy);g*=smoothstep(17.,5.,r);
 float l=dot(g,normalize(vec2(.45,.9)))*3.4,l2=dot(g,normalize(vec2(-.85,.5)))*3.;l=l/(1.+abs(l)*.5);
 float a=pow(clamp(.5+l*.6,0.,1.),6.),b=pow(clamp(.5+l2*.55,0.,1.),8.);
 vec3 lite=vec3(.80,.815,.83)+l*.33+a*.28;lite=mix(lite,vec3(.36,.38,.41),clamp(-l-.45,0.,1.)*.9);
 vec3 deep=vec3(.010)+vec3(.80,.84,.90)*(pow(clamp(.5+l*.75,0.,1.),4.)*1.9+pow(clamp(.5+l2*.7,0.,1.),5.)*.9)*smoothstep(.0,.16,length(g));
 float c=0.,sh=1.;for(int i=0;i<8;i++){vec4 s=S[i];vec2 q=w-s.xy;c+=s.w*exp(-dot(q,q)*.11)*1.5;vec4 f=F[i];vec2 k=vec2(q.x*f.x+q.y*f.y,-q.x*f.y+q.y*f.x);vec2 x=max(abs(k)-f.zw,0.);sh*=1.-.62*min(1.,s.z*1.4)*exp(-dot(x,x)*9.)*exp(-length(x)*1.2);}
 vec3 sp=spectrum(h*3.6+l*.45+r*.035+.12);vec3 cl=mix(mix(vec3(.95),sp,.80)+a*.3-.12*max(-l,0.),sp*(.05+1.2*smoothstep(.05,.7,length(g)))+a*.7,D);
 vec3 m=mix(mix(lite,deep,D),cl,clamp(c,0.,1.))*sh;m=mix(m,B,smoothstep(7.5,15.,r));
 float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5);gl_FragColor=vec4(m+(n-.5)*.02,A);}`,
};
