varying vec2 uv0;
uniform sampler2D frame;
uniform sampler2D depths;
uniform sampler2D glow;
uniform sampler2D contact;
uniform sampler2D outline;
uniform float highlight;
uniform vec2 stepAO;
uniform vec2 pixel;
uniform float focus;
uniform float streetView;
uniform float lens;
uniform float bokeh;
uniform float day;
uniform float detail;
float depth(vec2 uv){
 float z=texture2D(depths,uv).x;
 return .24*180./(180.-z*(180.-.24));
}
float rand(vec2 uv){return fract(52.982*fract(dot(uv,vec2(.06711,.005837))));}
vec3 read(vec2 q){return texture2D(frame,q).rgb;}
void main(){
 vec2 uv=uv0;
 float z=depth(uv);
 float grain=rand(gl_FragCoord.xy);
 float diff=abs((z-focus)/max(z,1.));
 float trim=smoothstep(.282,.539,abs(uv.y-.528));
 float blur=clamp(diff-.073,0.,.86);
 float amount=(smoothstep(.0,.521,blur)*.0057+trim*smoothstep(.012,.275,diff)*.0037)*bokeh;
 amount*=z<focus?.87:1.;
 amount*=1.-streetView*.81;
 vec2 unit=vec2(pixel.x/pixel.y,1.);
 vec3 center=read(uv);
 vec3 color=center;
 if(amount>pixel.y*.45){
  vec2 sampleDir=vec2(1.,.0);
  mat2 rotate=mat2(-.737369,.67549,-.67549,-.737369);
  float weights=1.;
  const int taps=19;
  for(int i=1;i<=taps;i++){
   sampleDir=rotate*sampleDir;
   vec2 p=uv+unit*sampleDir*sqrt(float(i)/float(taps))*amount;
   float a=depth(p);
   float weight=1.-.89*smoothstep(.03,.09,(z-a)/z);
   color+=read(p)*weight;
   weights+=weight;
  }
  color/=weights;
 }else{
  vec3 n=read(uv+vec2(0.,pixel.y)),s=read(uv-vec2(0.,pixel.y)),e=read(uv+vec2(pixel.x,0.)),w=read(uv-vec2(pixel.x,0.));
  vec3 avg=(n+s+e+w)*.25;
  color=mix(center,avg,.13+.22*smoothstep(.09,.4,length(center-avg)));
 }
 if(z<focus+25.&&detail>.1){
  float ao=0.,total=.04;
  vec2 start=(floor(uv/stepAO)+.5)*stepAO;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
   vec2 q=start+vec2(float(i),float(j))*stepAO;
   vec2 d=(uv-q)/stepAO;
   vec3 s=texture2D(contact,q).rgb;
   float zs=dot(s.gb,vec2(180.,180./255.));
   float k=1.-smoothstep(.024,.17+z*.0045,abs(zs-z));
   float w=k/(.87+dot(d,d));
   ao+=s.r*w;total+=w;
  }
  color*=1.-vec3(.414,.39,.329)*ao/total*detail;
 }
 vec3 g=texture2D(glow,uv).rgb;
 color+=g*(.53+.32*(1.-day));
 color=clamp(color,0.,1.16);
 color=mix(color,color*color*(3.-2.*color),.151);
 color=vec3(.027,.025,.045)+color*vec3(.981,.978,.96);
 color=mix(vec3(dot(color,vec3(.27,.61,.12))),color,1.054);
 vec2 q=uv*2.-1.;
 color*=1.-dot(q,q)*.053;
 color+=(grain-.5)*.016;
 if(highlight>.5){
  float centerMask=texture2D(outline,uv).r,hi=centerMask,lo=centerMask;
  vec2 dir=vec2(1.,0.);
  for(int i=0;i<8;i++){
   float q=texture2D(outline,uv+dir*pixel*2.17).r;
   hi=max(hi,q);lo=min(lo,q);
   dir=mat2(.7071,.7071,-.7071,.7071)*dir;
  }
  color=mix(color,vec3(1.,.34,.22),centerMask*.188);
  color=mix(color,mix(vec3(1.,.285,.186),vec3(1.,.79,.57),centerMask*.67),(hi-lo)*.94);
 }
 gl_FragColor=vec4(color,1.);
}
