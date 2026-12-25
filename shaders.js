import { seeded } from './util.js';
// Flat colour only: hard bands, no gradients except the sky. Values are written to the screen as-is (sRGB in, sRGB out).
export const FLAT_VS = `
attribute vec4 rgba; attribute float tag; varying vec4 vC;
uniform vec2 look; uniform vec3 tint,wash; uniform float blink,squash,alpha,time,dim;
#ifdef PINS
uniform vec4 pA[PINS],pB[PINS]; uniform vec2 pC[PINS]; // puppet pins. pA: centre, reach, solid core. pB: pivot, turn, stretch. pC: shift
#endif
#ifdef TWIST
uniform float twist;
#endif
#ifdef CLIP
varying vec2 vP;
#endif
#ifdef INST
attribute vec4 iA; attribute vec4 iT; attribute vec4 iB; // iA: x, y, scale, turn. iT: colour, facing. iB: squash, blink, haze, alpha
#ifdef BIRD
attribute vec3 iD; attribute vec3 iL;
#endif
#endif
#ifdef BILAYER
uniform vec4 push; uniform float open_;
float bend(float x){ float d=x-push.x; return push.y*exp(-d*d*4.2)+push.z*sin(abs(d)*9.-push.w*11.)*exp(-abs(d)*1.1-push.w*2.4)+.012*sin(x*3.+push.w*.0+look.x); }
#endif
void main(){
  vec2 p=position.xy, L=look; vec3 T=tint;
  #ifdef PINS
    vec2 p0=p; for(int i=0;i<PINS;i++){ float w=1.-smoothstep(pA[i].w,pA[i].z,length(p0-pA[i].xy)); if(w>0.){ vec2 d=p0-pB[i].xy; float a=pB[i].z*w,cs=cos(a),sn=sin(a); p+=mat2(cs,sn,-sn,cs)*d-d+pC[i]*w+vec2(0.,d.y*pB[i].w*w); } }
  #endif
  #ifdef WOB
    p+=WOB*vec2(sin(p.y*4.1+time*.8)+sin(p.x*2.3-time*.5),cos(p.x*3.7+time*.7)+sin(p.y*2.9+time*.45));
  #endif
  #ifdef TWIST
    { float a=twist*(1.-min(length(p),1.)),cs=cos(a),sn=sin(a); p=mat2(cs,sn,-sn,cs)*p; }
  #endif
  float b=blink,q=squash,al=1.;
  vec3 D0=T*.7,H0=T;
  #ifdef INST
    T=iT.rgb; q=iB.x; b=iB.y; al=iB.w; vec3 D=T*.7,H=mix(T,vec3(1.),.6);
    #ifdef BIRD
    D=iD; H=iL;
    #endif
    D0=D; H0=H; 
  #endif
  vec3 c=rgba.rgb; float a=rgba.a;
  if(tag<.5){} else if(tag<1.5) c*=T; else if(tag<2.5) c=H0; else if(tag<3.5) c=D0; else if(tag<4.5) p+=L; else if(tag<7.){ float h=tag-6.; if(fract(h*13.7+floor(time*.22+h*5.)*.37)>.72) c=vec3(.25,.10,.46); } else if(tag>35.5) a*=b; else { c=T; a*=b; }
  c=mix(c,wash,dim); p.y=(p.y+.86)*q-.86; p.x/=sqrt(q);
  #ifdef INST
    p.x*=iT.w;
    float s=sin(iA.w),k=cos(iA.w); vec2 o=iA.xy;
    #ifdef BILAYER
      float sl=(bend(o.x+.02)-bend(o.x-.02))/.04; float th=atan(sl); s=sin(iA.w+th); k=cos(iA.w+th); o.x-=sin(th)*o.y; o.y+=bend(iA.x); o.x+=sign(iA.x)*open_*1.5;
    #endif
    p=mat2(k,s,-s,k)*p*iA.z+o; c=mix(c,wash,iB.z);
  #endif
  vC=vec4(c,a*alpha*al); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,0.,1.);
  #ifdef CLIP
    vP=(modelMatrix*vec4(p,0.,1.)).xy;
  #endif
}`;
export const FLAT_FS = `varying vec4 vC;
#ifdef CLIP
varying vec2 vP; uniform vec3 clip;
#endif
void main(){ vec4 c=vC;
#ifdef CLIP
  float e=length(vP-clip.xy),w=fwidth(e); c.a*=1.-smoothstep(clip.z-w,clip.z+w,e);
#endif
  if(c.a<.004) discard; gl_FragColor=c; }`;

const NOISE = `
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return ns(p)*.6+ns(p*2.03+7.1)*.28+ns(p*4.1+3.7)*.12; }
float edge(float v,float t){ float w=fwidth(v)*.75+1e-5; return smoothstep(t-w,t+w,v); }`;

// one broken orbit with round ends. k squashes the circle into an ellipse
const ARC = `void A(inout vec4 c,vec2 p,float k,float R,float W,float a0,float L,float sp,vec3 col){ vec2 e=vec2(p.x,p.y/k); float r=length(e); float d=(r-R)/length(vec2(p.x,p.y/(k*k)))*r; float th=atan(e.y,e.x),da=max(abs(mod(th-a0-t*sp+3.14159,6.28318)-3.14159)-L*.5,0.); float sn=e.y/r,cs=e.x/r; float q=length(vec2(d,da*R*sqrt(sn*sn+k*k*cs*cs))); float w=fwidth(p.x)*.8; float m=1.-smoothstep(W-w,W+w,q); c=mix(c,vec4(col,1.),m); }`;
const vec = h => { const n = parseInt(h.slice(1), 16); return `vec3(${[n >> 16, n >> 8 & 255, n & 255].map(v => (v / 255).toFixed(3)).join(',')})`; };
const f = v => { const s = String(+v.toFixed(3)); return s.includes('.') ? s : s + '.'; };
const orbits = (list, p, k, seed) => { const r = seeded(seed); return list.map(([R, W, cols, gap, sp]) => { let a = r() * 6, end = a + 6.283 - gap, o = ''; while (a < end) { const L = .3 + r() * 1.5; if (r() < .85) o += `A(c,${p},${f(k)},${f(R)},${f(W)},${f(a + L / 2)},${f(Math.min(L, end - a))},${f(sp)},${vec(cols[r() * cols.length | 0])});`; a += L + gap; } return o; }).join('\n'); };
export const QUAD_VS = `varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,0.,1.); }`;
export const PLANE_VS = `varying vec2 v; void main(){ v=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

// Sky behind everything: deep colour, one big soft glow at the point you are falling towards, and drifting bokeh
export const SKY_FS = `varying vec2 v; uniform vec3 a,b,c,d; uniform float amt,bok,z,t,asp; uniform vec2 foc; ${NOISE}
void main(){ vec2 u=v*vec2(asp,1.); vec3 col=mix(b,a,smoothstep(-1.05,1.,v.y)); float r=length((u-foc)*vec2(.8,1.)); col=mix(col,c,amt*(1.-smoothstep(0.,1.35,r)));
  if(bok>.01) for(int k=0;k<2;k++){ float f=float(k),S=1.7+f*1.2; vec2 g=u*S+vec2(t*(.03+.02*f),t*.02)+f*9.3; vec2 id=floor(g); float h=h1(id+f*3.); vec2 o=.3+.4*vec2(h1(id+1.7),h1(id+4.2)); float R=.10+.18*h; float m=1.-smoothstep(R*mix(.55,.9,f),R,length(fract(g)-o)); col=mix(col,d,m*bok*step(h,.55)*.42); }
  gl_FragColor=vec4(col,1.); }`;

// Stars repeat across five depths, so the field never runs out while zooming
export const STAR_VS = `attribute vec4 iS; attribute vec2 iK; varying vec2 v; varying vec4 vC; varying float vK; uniform float z,t,alpha,warp; uniform vec2 foc;
void main(){ float k=fract(iS.z+z*.21),s=exp((k-.45)*2.6); vec2 o=iS.xy*s; float h=iK.x; vK=h<.76?0.:h<.87?1.:h<.955?2.:3.; float r=vK<.5?mix(.0028,.0095,iK.y*iK.y):vK<1.5?mix(.013,.02,iK.y):vK<2.5?mix(.013,.022,iK.y):mix(.05,.085,iK.y); r*=.65+.45*s; if(vK>1.5) r*=.86+.14*sin(t*1.8+iS.x*40.);
  vec2 q=position.xy*r; if(vK<.5){ vec2 d=normalize(o+1e-4); float len=1.+min(warp*length(o)*5.,18.); q=d*q.x*len+vec2(-d.y,d.x)*q.y; } v=position.xy;
  float c=fract(h*91.7); vec3 col=c<.16?vec3(1.):c<.34?vec3(.48,.16,1.):c<.50?vec3(.94,.17,.82):c<.66?vec3(.17,.33,1.):c<.78?vec3(.12,.78,1.):c<.90?vec3(.36,.10,.66):vec3(1.,.54,.12); if(vK>2.5) col=c<.5?vec3(.56,.26,1.):c<.75?vec3(1.,.48,.16):vec3(.25,.6,1.);
  vC=vec4(col,alpha*mix(.55,1.,fract(h*37.))*smoothstep(0.,.16,k)*smoothstep(1.,.86,k)); gl_Position=projectionMatrix*viewMatrix*vec4(foc+o+q,0.,1.); }`;
export const STAR_FS = `varying vec2 v; varying vec4 vC; varying float vK; void main(){ float r=length(v),a; vec3 c=vC.rgb; vec2 q=abs(v);
  if(vK<.5) a=1.-smoothstep(.8,1.,r);
  else if(vK<1.5){ a=.34*(1.-smoothstep(.92,1.,r)); float k=1.-smoothstep(.40,.48,r); a=max(a,k); c=mix(c,vec3(1.),k); }
  else if(vK<2.5) a=1.-smoothstep(.95,1.05,pow(q.x,.62)+pow(q.y,.62));
  else { float x=max(step(q.y,.035*(1.-q.x))*(1.-q.x*.5),step(q.x,.035*(1.-q.y))*(1.-q.y*.5)); a=max(x,.42*(1.-smoothstep(0.,.5,r))); float k=1.-smoothstep(.085,.105,r); a=max(a,k); c=mix(c,vec3(1.),max(k,.0)); }
  a*=vC.a; if(a<.01) discard; gl_FragColor=vec4(c,a); }`;

export const ORBIT_FS = `varying vec2 v; uniform float alpha; uniform float rad[7]; void main(){ float r=length(v),w=fwidth(r),a=0.; for(int i=0;i<7;i++) a=max(a,1.-smoothstep(w*.7,w*1.7,abs(r-rad[i]))); if(a<.01) discard; gl_FragColor=vec4(.66,.6,1.,a*.5*alpha); }`;

// The map is flat on purpose: coastlines and clouds are pills sliding behind a round window, shaded by one straight cut
export const EARTH_FS = `varying vec2 v; uniform sampler2D map,inner; uniform float lon,t,alpha; uniform vec3 lens; ${ARC}
// the inside is one of the traced pictures, drawn once into a texture. The solid core turns on its own
vec3 inside(vec2 p,float r){ float a=r<.298?t*.12:0.,c=cos(a),s=sin(a); return texture2D(inner,mat2(c,s,-s,c)*p*.49+.5).rgb; }
void main(){ float r=length(v),w=fwidth(r); vec4 o=vec4(${vec('#2B6BFF')},r<1.075?.42:r<1.16?.2:.09); o.a*=1.-smoothstep(1.26-w,1.26,r);
  vec2 m=vec2(lon+v.x*1.32,v.y*1.32)/vec2(6.28318,3.14159)+.5; float aw=fwidth(v.x)*42.; aw=clamp(aw,.02,.3); vec2 q=texture2D(map,m).rg; float land=smoothstep(.5-aw,.5+aw,q.r),cl=smoothstep(.5-aw,.5+aw,texture2D(map,m+vec2(t*.0035,0.)).g);
  float n=smoothstep(.06-w,.06+w,v.x); vec3 g=mix(mix(${vec('#2196EE')},${vec('#1660DC')},n),mix(${vec('#45D266')},${vec('#2A9488')},n),land); g=mix(g,mix(vec3(1.),${vec('#A9B6F5')},n),cl); o=mix(o,vec4(g,1.),1.-smoothstep(1.-w,1.+w*.2,r));
  if(lens.z>.001){ float dl=length(v-lens.xy)-lens.z,lw=fwidth(dl),il=1.-smoothstep(-lw,lw,dl); float whole=step(1.3,lens.z); vec4 k=r<1.?vec4(inside(v,r),1.):whole>.5?vec4(${vec('#FF4A6A')},r<1.075?.34:r<1.16?.17:r<1.26?.08:0.):vec4(${vec('#12006B')},.75); o=mix(o,k,il); o=mix(o,vec4(1.),(1.-smoothstep(lw*2.2,lw*3.4,abs(dl)))*(1.-whole)); vec2 gl=v-lens.xy; float ga=atan(gl.y,gl.x),gs=max(abs(ga-2.35)-.32,0.)*lens.z*.84; float gd=length(vec2(length(gl)-lens.z*.84,gs)); o=mix(o,vec4(1.),.8*(1.-whole)*(1.-smoothstep(.014-lw,.014+lw,gd))); }
  o.a*=alpha; if(o.a<.004) discard; gl_FragColor=o; }`;

export const CELL_FS = `varying vec2 v; uniform float t,alpha; ${ARC}
void main(){ float a=atan(v.y,v.x); float R=1.+.022*sin(a*3.+t*.7)+.014*sin(a*5.-t*.9)+.01*sin(a*8.+t*1.3); float r=length(v)/R,w=fwidth(r); if(r>1.12) discard; vec4 c=vec4(${vec('#0FA3B8')},1.);
  vec2 q=v/R; float in_=length(q-vec2(-.06,.06)); if(in_<.86) c.rgb=${vec('#14BDB9')}; if(in_<.62) c.rgb=${vec('#22CDB4')};
  ${orbits([[.90, .012, ['#6BF5DC', '#0A86A8'], .5, .02]], 'q', 1, 3)}
  c.rgb=mix(c.rgb,${vec('#0A7F9E')},smoothstep(.945-w,.945+w,r)); c.rgb=mix(c.rgb,${vec('#9CFFE4')},smoothstep(.968-w,.968+w,r)); c=mix(c,vec4(${vec('#4FF0E0')},.18),smoothstep(1.-w,1.+w,r)); c.a*=1.-smoothstep(1.09-w,1.09,r);
  c.a*=alpha; if(c.a<.004) discard; gl_FragColor=c; }`;

export const SHELL_FS = `varying vec2 v; uniform float t,alpha; ${NOISE} ${ARC}
void main(){ float r=length(v); if(r>1.) discard; vec4 c=vec4(${vec('#5B3FFF')},r<.42?.30:r<.7?.19:.10);
  vec2 g=v*24.; vec2 id=floor(g); float tick=floor(t*1.6+h1(id)*7.); float q=h1(id*1.37+tick*1.7); float den=exp(-pow((r-.7)*6.,2.))*.42+exp(-pow((r-.42)*7.,2.))*.42; vec2 o=vec2(h1(id*1.7+tick),h1(id*2.3-tick))-.5; float R=.07+.10*h1(id+tick*.3); if(q<den){ float d=length(fract(g)-.5-o*.6); float m=1.-smoothstep(R,R+.05,d); c=mix(c,vec4(q<den*.4?${vec('#1FC8FF')}:${vec('#8B6BFF')},1.),m*.85); }
  ${orbits([[.42, .008, ['#8B6BFF', '#1FC8FF'], .3, .5], [.70, .008, ['#8B6BFF', '#5B7BFF', '#1FC8FF'], .24, -.28], [.985, .006, ['#5B3FFF'], .2, .05]], 'v', 1, 17)}
  gl_FragColor=vec4(c.rgb,c.a*alpha*(1.-smoothstep(.992,1.,r))); }`;

export const DNA_VS = `attribute vec3 iD; varying vec4 vC; varying vec2 v; uniform float t,alpha,part; void main(){ float x=iD.x*.052,ph=x*4.6+t*.8; float y=cos(ph)*.3,z=sin(ph); vec2 p=position.xy; v=p; vec2 o; vec3 c; float al=alpha;
  if(iD.y<.5){ if(abs(part-1.)>.5) al=0.; float up=p.y>0.?1.:0.; o=vec2(x+p.x*.012,y*p.y); vec3 A=iD.z<.25?vec3(1.,.79,.24):iD.z<.5?vec3(1.,.31,.55):iD.z<.75?vec3(.1,.83,.77):vec3(1.,.54,.17); vec3 B=iD.z<.25?vec3(1.,.31,.55):iD.z<.5?vec3(1.,.79,.24):iD.z<.75?vec3(1.,.54,.17):vec3(.1,.83,.77); c=mix(A,B,up); v=vec2(0.); }
  else { float sg=iD.y<1.5?1.:-1.; float dz=z*sg; bool front=dz>0.; if((part<.5&&front)||(part>1.5&&!front)||abs(part-1.)<.5) al=0.; o=vec2(x,y*sg)+p*(.046+.012*dz); c=sg>0.?vec3(.545,.30,1.):vec3(1.,.30,.62); c=mix(c,vec3(.10,.03,.42),.42*(.5-.5*dz)); }
  vC=vec4(c,al); gl_Position=projectionMatrix*modelViewMatrix*vec4(o,0.,1.); }`;
export const DNA_FS = `varying vec4 vC; varying vec2 v; void main(){ if(vC.a<.01||length(v)>1.) discard; vec3 c=vC.rgb; float w=fwidth(v.x)*1.2; if(w>0.){ c=mix(c,c*vec3(.72,.55,.86),smoothstep(.94-w,.94+w,length(v-vec2(-.20,.20)))); vec2 q=mat2(.707,.707,-.707,.707)*(v-vec2(-.42,.44)); q.x-=clamp(q.x,-.16,.16); c=mix(c,vec3(1.),.75*(1.-smoothstep(.11-w,.11+w,length(q)))); } gl_FragColor=vec4(c,vC.a); }`;

export const TRAIL_VS = `attribute vec4 iP; attribute vec2 iB; varying vec2 v; varying vec4 vC; varying float vL,vS; uniform float t,alpha;
void main(){ float age=t-iB.x,pop=clamp(age*5.,0.,1.); pop=1.+(1.-pop)*1.4; vec2 a=iP.xy,b=iP.zw,d=b-a; float L=length(d); vec2 n=L>1e-5?d/L:vec2(1.,0.); float w=iB.y>.5?.05*pop*(.8+.2*sin(t*3.+iB.y*7.)):.0085*pop; vec2 q=position.xy; vec2 p=iB.y>.5?b+q*w:mix(a,b,q.x*.5+.5)+n*q.x*w+vec2(-n.y,n.x)*q.y*w; v=iB.y>.5?q:vec2(q.x*(L*.5+w),q.y*w); vL=L*.5; vS=iB.y>.5?1.:-w;
  vec3 c0=vec3(1.,.79,.24),c1=vec3(1.,.31,.55),c2=vec3(.1,.83,.77); float k=fract(iB.x*.16); vC=vec4(k<.33?mix(c0,c1,k*3.):k<.66?mix(c1,c2,k*3.-1.):mix(c2,c0,k*3.-2.),alpha); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,0.,1.); }`;
export const TRAIL_FS = `varying vec2 v; varying vec4 vC; varying float vL,vS; void main(){ float a; vec3 c=vC.rgb; if(vS<0.){ float d=length(vec2(max(abs(v.x)-vL,0.),v.y)); a=1.-smoothstep(-vS*.82,-vS,d); } else { vec2 q=abs(v); a=max(step(q.y,.1*(1.-q.x)),step(q.x,.1*(1.-q.y))); a=max(a,1.-smoothstep(.2,.24,length(v))); c=vec3(1.,.98,.9); } a*=vC.a; if(a<.01) discard; gl_FragColor=vec4(c,a); }`;

// Last pass: the cursor bends light. bh = x, y, strength
export const POST_FS = `varying vec2 v; uniform sampler2D tex; uniform vec3 bh; uniform float asp,flash;
void main(){ vec2 p=v*vec2(asp,1.),d=p-bh.xy; float r=length(d)+1e-5,R=bh.z; vec2 q=p; if(R>.002) q=bh.xy+d*(1.-R*R/(r*r)*smoothstep(R*9.,R*1.5,r)); vec2 u=abs(fract((q/vec2(asp,1.)*.5+.5)*.5)*2.-1.); u=1.-u; vec2 uv=q/vec2(asp,1.)*.5+.5; uv=mix(uv,1.-abs(1.-mod(uv,2.)),1.); vec3 c=texture2D(tex,uv).rgb;
  if(R>.002){ float w=fwidth(r); float H=R*.62; c=mix(vec3(.02,.0,.08),c,smoothstep(H-w,H+w,r)); float g=smoothstep(w*2.,0.,abs(r-H*1.08)-w); c=mix(c,vec3(1.,.95,.8),g);
    float up=step(0.,d.y+H*.1); float ar=(r-H)/H; if(up>.5&&ar>.12&&ar<.62) c=ar<.27?vec3(1.,.93,.7):ar<.44?vec3(1.,.72,.24):vec3(1.,.42,.35);
    vec2 e=vec2(d.x+d.y*.25,d.y*4.6-d.x*.5)/H; float el=length(e); float front=step(e.y,0.); if(el>1.18&&el<2.5&&(front>.5||r>H)) { c=el<1.5?vec3(1.,.95,.78):el<1.95?vec3(1.,.76,.26):el<2.25?vec3(1.,.5,.24):vec3(.95,.26,.47); } }
  c=mix(c,vec3(1.,.97,.88),flash); gl_FragColor=vec4(c,1.); }`;
