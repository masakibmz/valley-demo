attribute vec3 paint;
attribute vec3 info;
varying vec3 pigment;
varying vec3 pos;
varying vec3 norm;
varying vec3 extra;
varying vec4 lightPos;
uniform mat4 lightMatrix;
uniform sampler2D field;
uniform sampler2D cover;
uniform float clock;
uniform vec3 lookAtWorld;
uniform vec3 eyeAxis;
uniform vec4 breeze;
uniform float touchTime;
uniform float reach;
vec4 plot(vec2 p) {return texture2D(field,(p/60.+.5)*(384./385.)+.5/385.);}
float packedH(ivec2 p){return dot(texelFetch(field,clamp(p,ivec2(0),ivec2(384)),0).rg,vec2(65280.,255.))/3200.-4.;}
float land(vec2 p, out float gradient){
 vec2 q=(p+30.)*6.4;ivec2 g=ivec2(floor(q));vec2 f=fract(q);
 // Reuse the four bilinear taps. Blades on near-vertical faces would stick out sideways.
 float a=packedH(g), b=packedH(g+ivec2(1,0));
 float c=packedH(g+ivec2(0,1)), d=packedH(g+ivec2(1,1));
 gradient=6.4*length(vec2(mix(b-a,d-c,f.y),mix(c-a,d-b,f.x)));
 return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
}
void main(){
 vec3 p=position, n=normal;
 int k=int(info.x+.5);
 if(info.z>.0&&info.z+.452>clock){
  float age=clock-info.z;
  if(k==1&&info.y>.2&&age<0.){gl_Position=vec4(-5.,-5.,-5.,1.);return;}
  if(k==2||k==1){
   p.y+=info.y*(exp(-max(0.,age)*13.)*cos(max(0.,age)*16.));
  }
  if(k==4||k==9||k==17){
   if(age<.0){gl_Position=vec4(-5.,-5.,-5.,1.);return;}
   p.y=mix(info.y,p.y,1.-exp(-age*24.)*cos(age*13.));
  }
 }
 extra=info;
 pigment=paint;
 #ifdef USE_INSTANCING
 float behind=dot(instanceMatrix[3].xyz-lookAtWorld,eyeAxis);
 float flank=abs(dot((instanceMatrix[3].xyz-lookAtWorld).xz,vec2(eyeAxis.z,-eyeAxis.x)));
 float close=smoothstep(12.0,31.,length(cameraPosition-lookAtWorld));
 float openSide=smoothstep(1.24+1.74*close,4.6+5.4*close,flank);
 float cut=smoothstep(2.9+3.2*close+1.28*openSide,4.85+4.79*close+openSide*(3.21+1.35*close),behind);
 if(cut>.996){gl_Position=vec4(-5.,-5.,-5.,1.);return;}
 p*=1.-cut;
 p=(instanceMatrix*vec4(p,1.)).xyz;
 n=mat3(instanceMatrix)*n;
 #ifdef USE_INSTANCING_COLOR
 pigment*=instanceColor;
 #endif
 #endif
 vec3 w=(modelMatrix*vec4(p,1.)).xyz;
 vec3 nn=normalize(mat3(modelMatrix)*n);
 if(k==8){
  vec2 d=vec2(.15625,0.);
  ivec2 g=ivec2(round((w.xz+30.)*6.4));
  w.y=packedH(g);
  nn=normalize(vec3(packedH(g-ivec2(1,0))-packedH(g+ivec2(1,0)),.3125,packedH(g-ivec2(0,1))-packedH(g+ivec2(0,1))));
 }
 if(k==5||k==20){
  vec2 anchor=info.yz;
  vec4 s=plot(anchor);
  float gradient;
  float h=land(anchor,gradient);
  float size=(1.-smoothstep(.79,1.46,gradient))*smoothstep(.055,.32,h)*(1.-smoothstep(.14,.84,s.b))*(1.-.75*s.a)*(1.-smoothstep(.971,.997,s.a));
  size*=1.-smoothstep(.17,.66,texture2D(cover,(anchor/60.+.5)*(384./385.)+.5/385.).r);
  if(size<.09){gl_Position=vec4(-5.,-5.,-5.,1.);return;}
  float sw=sin(anchor.x*1.63+anchor.y*.91+clock*1.72)+.6*sin(anchor.y*2.7+clock*2.1);
  w.x+=sw*w.y*.23;
  w.y=h+w.y*size-.013;
  pigment*=1.-s.a*.38;
 }
 if(k==18){
  float f=info.z, rim=smoothstep(.42,1.,abs(info.y));
  float wave=sin(f*18.93-clock*4.719+info.y*2.5)+.52*sin(f*41.1-clock*8.83-info.y*4.8);
  w.y+=.009*wave;
  w.xz+=vec2(.017,.009)*wave*rim*smoothstep(.03,.3,f);
 }
 if(k==4||k==9||k==14||k==10){
  float wind=sin(clock*1.38+w.x*.73+w.z*.75)+.27*sin(clock*3.+w.y*2.5+w.z*1.73);
  w.x+=wind*(k==10?.078*info.y:.022);
  w.z+=wind*(k==10?.126*info.y:.011);
  w.y+=.013*sin(wind*1.3+w.z*6.);
 }
 float age=clock-touchTime;
 if(age>=0.&&age<.86&&(k==4||k==5||k==9||k==14||k==20)){
   vec2 delta=w.xz-breeze.xy;
   float r=length(delta);
   float extent=1.-smoothstep(.143,reach,r);
   float wave=sin(age*12.8+.63-.49*r)*exp(-age*4.67);
   float blade=(k==5||k==20)?min(.113,max(.0,position.y*.377)):(k==14?.132:.071);
   vec2 bend=breeze.zw+.32*delta/max(.1,r);
   w.xz+=bend*extent*wave*blade;
   w.y-=.031*extent*abs(wave);
 }
 if(k==14){
  w+=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*info.y;
  w+=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*info.z;
  extra.yz=sign(info.yz);
 }
 pos=w;norm=nn;
 lightPos=lightMatrix*vec4(w+nn*.017,1.);
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}
