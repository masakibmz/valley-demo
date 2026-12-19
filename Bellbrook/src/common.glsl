uniform sampler2D paper;
uniform sampler2D field;
uniform vec3 sunDir;
uniform vec3 sunshine;
uniform vec3 fill;
uniform vec3 air;
uniform vec3 zenith;
uniform float day;
uniform float sunset;
uniform float clock;
uniform float localHour;
uniform float focus;
uniform float fogStrength;
uniform float humidity;
uniform float rain;
uniform float streetView;
uniform float japanese;
uniform float mirror;
float noise(vec2 p){return texture2D(paper,p/256.).r;}
vec4 plot(vec2 p){return texture2D(field,(p/60.+.5)*(384./385.)+.5/385.);}
vec3 skyColour(vec3 ray){
 float y=max(.0,ray.y);
 float halo=max(.0,dot(ray,sunDir));
 vec3 sky=mix(air,zenith,smoothstep(-.08,.72-japanese*.246,y));
 sky+=vec3(.161,.058,.011)*sunset*japanese*(1.-smoothstep(.01,.335,y));
 sky+=sunshine*pow(halo,22.)*.26+vec3(1.,.98,.9)*pow(halo,700.)*.55;
 vec2 q=ray.xz/max(.05,y+.04)*2.3+clock*.006;
 float cloud=noise(q*1.2)*.54+noise(q*2.9)*.27+noise(q*6.4)*.14+noise(q*15.)*.05;
 sky=mix(sky,mix(vec3(.26,.32,.52),vec3(1.,.962,.91),day),smoothstep(.49,.65,cloud)*.71*smoothstep(.01,.15,y));
 vec2 st=ray.xz*266./(ray.y+.95);
 float star=texture2D(paper,(floor(st)+.5)/256.).r;
 sky+=(1.-day)*smoothstep(.984,1.,star)*smoothstep(.17,0.,length(fract(st)-.5))*(.7+.26*sin(clock+star*3689.));
 return mix(sky,air,.389*rain+.177*humidity);
}
vec3 mist(vec3 color,vec3 p,float distanceToEye){
 float d=max(0.,distanceToEye-focus*.872-1.1);
 float f=1.-exp(-d*.016*fogStrength-d*d*.00068*fogStrength);
 float w=smoothstep(6.,24.,d)*.172*(1.-smoothstep(0.,11.,p.y));
 float moisture=noise(p.xz*.187+vec2(clock*.021,0.));
 w+=smoothstep(6.5,18.,d)*moisture*.157;
 if(humidity>.001){
   float bank=smoothstep(-1.,10.,distanceToEye-focus*.74)*(1.-smoothstep(.2,8.9,p.y));
   w+=humidity*(.03+(.157+.246*moisture)*bank);
 }
 w+=.389*streetView*smoothstep(13.8,28.,distanceToEye);
 vec3 haze=mix(air,vec3(.773,.831,.921),day*(1.-sunset)*.49);
 color+=vec3(.084,.042,.008)*sunset*smoothstep(2.,17.,d);
 return mix(color,haze,clamp(f+w,0.,1.));
}
