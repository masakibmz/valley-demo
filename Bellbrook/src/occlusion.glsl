// Evaluate contact shadows at a lower resolution. The final pass gathers
// neighbours at similar depths, keeping the paper grain out of flat walls.
varying vec2 uv0;
uniform sampler2D depths;
uniform vec2 pixel;
uniform float focus;
uniform float lens;
float depth(vec2 uv){
 float z=texture2D(depths,uv).x;
 return .24*180./(180.-z*(180.-.24));
}
float rand(vec2 uv){return fract(52.982*fract(dot(uv,vec2(.06711,.005837))));}
float occ(float center,float a,float b,float rad){
 float da=center-a,db=center-b;
 float s=1.-smoothstep(.45*rad,1.5*rad,abs(da));
 float t=1.-smoothstep(.45*rad,1.5*rad,abs(db));
 return smoothstep(.015*rad,.39*rad,max(.0,da*s+db*t));
}
void main(){
 vec2 uv=uv0,unit=vec2(pixel.x/pixel.y,1.);
 float z=depth(uv),ao=0.;
 if(z<focus+25.){
  float angle=3.14159*rand(gl_FragCoord.xy);
  vec2 dir=vec2(cos(angle),sin(angle));
  for(int i=0;i<9;i++){
   float r=.034+float(i*i)*.00486;
   vec2 delta=unit*dir*max(pixel.y*1.48,r*lens/z);
   ao+=occ(z,depth(uv+delta),depth(uv-delta),.19+r*1.36);
   dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
  }
 }
 // Encode the linear distance across two normalized channels.
 float packedZ=clamp(z/180.,0.,1.)*255.;
 gl_FragColor=vec4(ao/9.,floor(packedZ)/255.,fract(packedZ),1.);
}
