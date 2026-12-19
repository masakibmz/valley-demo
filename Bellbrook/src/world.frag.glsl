precision highp sampler2DShadow;
uniform sampler2DShadow shadeTex;
uniform sampler2D lakeTex;
uniform sampler2D leafTex;
uniform mat4 lakeVP;
uniform float pixelShadow;
uniform float lit;
uniform vec3 lights[24];
uniform vec3 feet[20];
uniform vec3 brush;
uniform vec3 brushHue;
uniform float brushLife;
uniform vec2 wakes[4];
varying vec3 pos;
varying vec3 norm;
varying vec3 pigment;
varying vec3 extra;
varying vec4 lightPos;
float shade(vec3 n){
 vec3 q=lightPos.xyz/lightPos.w*.5+.5;
 if(any(greaterThan(abs(q-.5),vec3(.5))))return 1.;
 q.z-=.00011+.00022*(1.-max(0.,dot(n,sunDir)));
 vec2 d=vec2(pixelShadow*1.42,0.);
 float c=texture(shadeTex,q);
 if(mirror>.5)return c;
 float r=texture(shadeTex,vec3(q.xy+d.xy,q.z))+texture(shadeTex,vec3(q.xy-d.xy,q.z))
        +texture(shadeTex,vec3(q.xy+d.yx,q.z))+texture(shadeTex,vec3(q.xy-d.yx,q.z));
 float e=texture(shadeTex,vec3(q.xy+d.xx,q.z))+texture(shadeTex,vec3(q.xy-d.xx,q.z))
        +texture(shadeTex,vec3(q.xy+vec2(d.x,-d.x),q.z))+texture(shadeTex,vec3(q.xy+vec2(-d.x,d.x),q.z));
 return c*.2+r*.12+e*.08;
}
float rand(vec2 uv){return fract(52.982*fract(dot(uv,vec2(.06711,.005837))));}
vec3 water(vec3 p,vec3 eye,float light){
 vec2 x=p.xz;
 vec4 s=plot(x);
 float dep=max(.0,4.-dot(s.rg,vec2(65280.,255.))/3200.);
 vec2 u=x*vec2(4.,17.);
 float l=noise(x*.86+clock*.17);
 float a=noise(u+vec2(.7,1.9)*clock+l*2.);
 float b=noise(u*vec2(1.7,2.45)+vec2(-1.4,-2.)*clock+l*3.);
 float c=noise(x*vec2(1.63,6.7)+vec2(.66,-.4)*clock);
 vec2 wav=vec2(((a-.5)*.5+(c-.5))*.014,((b-.5)*.37+(c-.5)*.88+(a-.5)*.55)*.043);
 vec4 uv=lakeVP*vec4(p,1.);
 vec2 uv2=uv.xy/uv.w*.5+.5;
 vec3 sky=texture2D(lakeTex,clamp(uv2+wav,.004,.996)).rgb;
 vec3 brook=mix(vec3(.52,.827,.745),vec3(.147,.58,.632),smoothstep(.0,1.04,dep+(l-.5)*.54));
 brook*=fill*.88+sunshine*(.13+.71*light);
 float fres=pow(clamp(1.-abs(eye.y),0.,1.),2.4);
 vec3 pool=mix(brook,sky,clamp(.24+fres*.72+.05*light,.10,.89));
 float glitter=smoothstep(.81,.97,a*.61+b*.39);
 float foam=1.-smoothstep(.014,.10,dep+(a-.5)*.139);
 float lines=smoothstep(.736,.84,a*.71+c*.29)*smoothstep(.41,.71,b);
 for(int i=0;i<4;i++){
  float d=length(x-wakes[i]);
  lines+=smoothstep(.06,.0,abs(fract(d*2.2-clock*.86)-.5))*smoothstep(1.53,.27,d)*.88;
 }
 float sunband=pow(max(.0,dot(normalize(-eye.xz),normalize(sunDir.xz))),18.);
 pool+=mix(vec3(.18,.33,.48),vec3(.94,1.,1.),day)*(max(foam*.55,lines*.58)+glitter*(.4+sunband+.66*light));
 pool+=sunshine*sunband*(.11+.16*a+.061*l)*light;
 return pool;
}
void main(){
 int k=int(extra.x+.5);
 if(mirror>.5&&pos.y<.005)discard;
 float ink=1.;
 if(k==14){
  vec2 q=extra.yz;
  vec2 axis=normalize(norm.xy+vec2(.17,.25));
  q=mat2(axis.x,axis.y,-axis.y,axis.x)*q;
  vec2 atlas=step(vec2(.0),norm.xz);
  vec4 brushLeaf=texture2D(leafTex,q*.25+.25+atlas*.5);
  if(brushLeaf.a<.39||max(abs(q.x),abs(q.y))>1.)discard;
  ink=.737+.343*brushLeaf.r;
 }
 vec3 n=normalize(norm);
 vec3 eye=cameraPosition-pos;
 float distanceToEye=length(eye);
 eye/=distanceToEye;
 float direct=shade(n);
 vec3 base=pigment*ink;
 vec2 uv=pos.xz+vec2(.54,1.23)*pos.y;
 if(k==8){
  vec4 s=plot(pos.xz);
  float soft=noise(uv*.62)*.64+noise(uv*1.92)*.26+noise(uv*6.2)*.1;
  float p=noise(uv*11.4);
  float blade=noise(uv*38.);
  float cliff=noise(uv*3.8)*.48+noise(uv*11.9)*.041;
  vec3 lawn=mix(vec3(.382,.618,.325),vec3(.827,.857,.467),smoothstep(.24,.80,soft));
  lawn=mix(lawn,vec3(.583,.735,.393),.18);
  lawn=mix(vec3(.84,.759,.565),lawn,smoothstep(.04,.355,pos.y+.081*p));
  lawn=mix(vec3(.444,.436,.436)+cliff*.39,lawn,smoothstep(.58,.837,n.y+.098*(p-.5)));
  lawn*=.901+.113*p+.072*blade;
  vec3 road=vec3(.875,.747,.56)*(.84+.13*soft+.105*p+.088*blade);
  float path=smoothstep(.15,.76,s.b+(p-.5)*.19);
  base=mix(lawn,road,path)*(1.-s.a*.45);
 }else if(k==22){
  vec2 grain=vec2(pos.x*.83+pos.z*.55,pos.y+.272*pos.x-.169*pos.z);
  float smear=noise(grain*2.16)*.571+noise(grain*5.68)*.289+noise(grain*17.45)*.141;
  float mineral=noise(uv*.937)*.548+noise(uv*4.161)*.269+noise(uv*12.88)*.181;
  float fissure=noise(grain*vec2(5.18,.94)+smear*1.739);
  float moss=smoothstep(.484,.71,mineral*.64+smear*.36+.13*n.y);
  base=mix(base,base*vec3(.76,1.039,.554),moss*.693);
  base*=(.865+.271*smear+.08*noise(uv*41.)-.169*smoothstep(.72,.851,fissure));
  base+=smoothstep(.74,.82,smear)*vec3(.127,.104,.083);
 }else if(k==1||k==2||k==3||k==17){
  float a=noise(uv*4.);
  float b=noise(uv*23.);
  float r=noise(uv*vec2(10.,56.)+a*.83);
  if(k==3||k==17)base*=.843+.14*a+.061*b+.14*r;
  else base*=.896+.084*a+.077*b+.047*r;
  if(k==1)base=mix(base,base*vec3(.851,.781,.741),smoothstep(.68,.77,a*.79+b*.21)*.62);
 }
 bool leaf=k==4||k==14||k==5||k==9||k==20;
 float ndl=dot(n,sunDir);
 float diffuse=leaf?(.48+.52*ndl):(.12+.88*max(.0,ndl));
 if(leaf){diffuse+=.12*pow(max(.0,dot(eye,-sunDir)),2.);direct=direct*.78+.22;}
 float hemi=clamp(.88+.16*n.y,.61,1.);
 vec3 color=base*(fill*hemi+sunshine*direct*diffuse);
 float edge=pow(1.-clamp(abs(dot(n,eye)),.0,1.),3.);
 color+=sunshine*direct*edge*(leaf?.17:.055);
 color+=vec3(.025,.027,.068)*(1.-direct)*(.4+.6*day);
 if(k==7){color+=sunshine*direct*pow(max(.0,dot(n,normalize(sunDir+eye))),16.)*.92;}
 if(k==6||k==11){
  vec3 glow=(k==11?vec3(1.53,1.06,.50):vec3(1.345,.838,.377))*(.94+.06*sin(pos.x*32.+pos.y*36.));
  color=mix(color+vec3(.125,.125,.145),glow,k==11?.35+lit*.65:lit);
 }
 if(k==12)color=water(pos,eye,direct);
 if(k==16)color+=.17+.08*sin(clock*3.5+pos.x*3.+pos.z);
 if(k==18){
  float a=extra.z>.0001?extra.y:pos.x*.8;
  float b=extra.z>.0001?extra.z*5.2:-pos.y;
  float t=noise(vec2(a*13.+.136*sin(clock*1.442+b),b*1.241-clock*4.6));
  float f=noise(vec2(a*34.,b*1.938-clock*9.31));
  float bubbles=noise(vec2(a*6.,b*4.9-clock*8.73));
  float foam=smoothstep(.599,.87,t*.61+f*.24+bubbles*.15)+.385*smoothstep(.714,.914,extra.z);
  if(extra.z>0.)foam+=.29*(1.-smoothstep(.0,.119,extra.z))+.31*smoothstep(.79,.987,abs(extra.y));
  color=mix(vec3(.179,.657,.644),vec3(.914,.997,1.),clamp(.119+foam*.85+t*.318,0.,1.))*(fill+sunshine*(.273+.26*direct));
 }
 if(k==19)color=base*1.38;
 if(lit>.01&&k!=6&&k!=11&&k!=15){
  float light=0.;
  for(int i=0;i<24;i++){
   vec3 delta=lights[i]-pos;
   float ds=dot(delta,delta);
   light+=max(.0,1.-ds*.15)*1.17/(1.+1.62*ds);
  }
  // Nearby lanterns share a pool of light. Roll off hotspots when sources meet.
  light=light/(1.+.322*light);
  color+=lit*light*vec3(1.,.575,.199)*(base*.94+.158);
 }
 if((k==8||k==1||k==3)&&n.y>.38&&mirror<.5){
  float stain=0.;
  for(int i=0;i<20;i++){
   vec3 diff=pos-feet[i];
   float sq=dot(diff,diff)+diff.y*diff.y;
   stain=max(stain,max(.0,1.-sq*7.17));
  }
  color*=1.-stain*stain*vec3(.39,.381,.29);
 }
 if(k!=6&&k!=11&&k!=19){
  vec3 shoulder=max(vec3(0.),color-.795);
  color=min(color,vec3(.795))+.257*(1.-exp(-shoulder*4.16));
 }
 color=mist(color,pos,distanceToEye);
 if(brush.z>.0&&mirror<.5&&k!=15&&(k==8||k==12||k==5||k==20||k==16)){
  float dist=length(pos.xz-brush.xy);
  float width=clamp(fwidth(dist)*1.45,.014,.074);
  float ring=1.-smoothstep(width*.32,width,abs(dist-brush.z));
  color=mix(color,brushHue,(ring*.9+.135*smoothstep(brush.z,brush.z*.84,dist))*brushLife);
 }
 gl_FragColor=vec4(color,1.);
}
