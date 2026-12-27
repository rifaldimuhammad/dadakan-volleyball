import * as THREE from 'three'

// Warna bola berganti tiap berpindah orang, memakai warna empat tim.
export const BOLA = [['#f4efe4', '#f4c21f', '#1f4fc4'], ['#f4efe4', '#2f6fe0', '#143a8c'], ['#fff6d8', '#f5bd16', '#8a5a00'], ['#f7e9e2', '#d92f2a', '#7c1210'], ['#eef3e2', '#2f9e4c', '#0f4f28']]

/** Bola voli 18 panel, dihitung di shader. Coraknya berganti dari a ke b dengan sapuan (sapu 0 ke 1). */
export function bahanBola(warna: string[]) {
  const un = { a: { value: warna.map(c => new THREE.Color(c)) }, b: { value: warna.map(c => new THREE.Color(c)) }, sapu: { value: 1 }, cahaya: { value: new THREE.Vector3(-.55, .72, .5).normalize() } }
  const bahan = new THREE.ShaderMaterial({
    uniforms: un,
    vertexShader: 'varying vec3 vO,vN; void main(){ vO=normalize(position); vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vO,vN; uniform vec3 a[3],b[3],cahaya; uniform float sapu;
      void main(){ vec3 q=abs(vO); vec2 e; float s=0.;
        if(q.x>=q.y&&q.x>=q.z){ e=vec2(vO.y,vO.z)/q.x; } else if(q.y>=q.z){ e=vec2(vO.z,vO.x)/q.y; s=1.; } else { e=vec2(vO.x,vO.y)/q.z; s=2.; }
        e=atan(e)/.7854; float k=(e.x+1.)*1.5; float i=min(floor(k),2.); float j=min(min(abs(k-1.),abs(k-2.))*.55,(1.-max(abs(e.x),abs(e.y)))*.8);
        float w=fract(sin(dot(vec2(i,s)+step(0.,s==0.?vO.x:s==1.?vO.y:vO.z)*3.,vec2(12.9,78.2)))*43758.5); int c=i==1.?0:(w>.5?1:2);
        vec3 A=c==0?a[0]:c==1?a[1]:a[2], B=c==0?b[0]:c==1?b[1]:b[2];
        vec3 d=mix(A,B,smoothstep(-.08,.08,sapu*2.4-1.2-vO.y));
        float t=smoothstep(.0,.045,j); d*=mix(.38,1.,t);
        float l=max(dot(vN,cahaya),0.); vec3 k2=d*(.34+.86*l)+pow(l,26.)*.16; gl_FragColor=vec4(k2,1.);
        #include <colorspace_fragment>
      }`,
  })
  return { bahan, un }
}
