/* The globe behind Flags & Shapes (27 Dec 2026). Loaded only when that quiz opens, and nothing here can stop it from working: if the pictures or the
   graphics chip aren't up to it, the page shows a still picture of the globe instead. The other dailies have line art, drawn by ART in index.html. */
(function(){
"use strict";
var D=document, W=window, M=Math, BASE=((D.currentScript&&D.currentScript.src)||"/bg/bg.js").replace(/[^\/]*$/,""), VQ=((D.currentScript&&D.currentScript.src)||"").replace(/^[^?]*/,"");
var RM=false; try{ RM=matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){}
var root=null, cv=null, gl=null, S=null, cur="", raf=0, last=0, T=0, slow=0, q=1, dead=false, manual=false;
var st={w:1,h:1,d:1, top:0,bot:0,left:0,right:0, p:0,pT:0, hit:0,miss:0, busy:0, v:null, wide:false, foc:0};
var lerp=function(a,b,t){ return a+(b-a)*t; }, clamp=function(x,a,b){ return x<a?a:x>b?b:x; }, sstep=function(a,b,x){ x=clamp((x-a)/(b-a),0,1); return x*x*(3-2*x); };
var lin=function(h){ var n=parseInt(h.slice(1),16); return [n>>16&255,n>>8&255,n&255].map(function(c){ c/=255; return c<=.04045?c/12.92:M.pow((c+.055)/1.055,2.4); }); };
var mix3=function(a,b,t){ return [lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]; };
function rng(s){ return function(){ s=(s*16807)%2147483647; return s/2147483647; }; }

/* ---------------- small WebGL helpers ---------------- */
var VS="attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}", quad=null;
var HEAD="precision highp float;\nuniform vec2 uR;uniform float uT;\n#define F gl_FragCoord\n"+
 "float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\n"+
 "vec2 h2(vec2 p){float n=h1(p);return vec2(n,h1(p+n+7.7));}\n"+
 "vec3 enc(vec3 c){c=max(c,0.);vec3 k=c/(1.+max(c-.72,0.)*.55);k=pow(k,vec3(1./2.2));return k+(h1(F.xy+fract(uT))-.5)/200.;}\n";
function sh(type,src){ var s=gl.createShader(type); gl.shaderSource(s,src); gl.compileShader(s); if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){ var e=gl.getShaderInfoLog(s); W.__bgerr=e; throw new Error("bg shader: "+e); } return s; }
function prog(fs,vs){ var p=gl.createProgram(); gl.attachShader(p,sh(gl.VERTEX_SHADER,vs||VS)); gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs)); if(!vs) gl.bindAttribLocation(p,0,"a"); gl.linkProgram(p); if(!gl.getProgramParameter(p,gl.LINK_STATUS)){ W.__bgerr=gl.getProgramInfoLog(p); throw new Error("bg link"); }
  var u={}, n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS); for(var i=0;i<n;i++){ var a=gl.getActiveUniform(p,i), k=a.name.replace(/\[0\]$/,""); u[k]={l:gl.getUniformLocation(p,a.name),t:a.type}; }
  return {p:p,u:u,set:function(o){ for(var k in o){ var x=u[k], v=o[k]; if(!x||v==null) continue; var t=x.t;
    if(t===gl.FLOAT) typeof v==="number"?gl.uniform1f(x.l,v):gl.uniform1fv(x.l,v); else if(t===gl.FLOAT_VEC2) gl.uniform2fv(x.l,v); else if(t===gl.FLOAT_VEC3) gl.uniform3fv(x.l,v); else if(t===gl.FLOAT_VEC4) gl.uniform4fv(x.l,v); else if(t===gl.FLOAT_MAT3) gl.uniformMatrix3fv(x.l,false,v); else if(t===gl.FLOAT_MAT4) gl.uniformMatrix4fv(x.l,false,v); else gl.uniform1i(x.l,v); } }}; }
function full(P,u){ gl.useProgram(P.p); P.set({uR:[cv.width,cv.height],uT:T}); P.set(u); gl.bindBuffer(gl.ARRAY_BUFFER,quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0); gl.drawArrays(gl.TRIANGLES,0,3); }
function tex(src,o){ o=o||{}; var t=gl.createTexture(), f=o.lum?gl.LUMINANCE:gl.RGBA; gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!!o.pre); gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  if(src.data) gl.texImage2D(gl.TEXTURE_2D,0,f,src.w,src.h,0,f,gl.UNSIGNED_BYTE,src.data); else gl.texImage2D(gl.TEXTURE_2D,0,f,f,gl.UNSIGNED_BYTE,src);
  var w=src.w||src.width, h=src.h||src.height, pot=!(w&(w-1))&&!(h&(h-1)), rp=o.rep&&pot?gl.REPEAT:gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,o.repx&&pot?gl.REPEAT:rp); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,rp); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  if(pot&&o.mip!==false){ gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); } else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  return t; }
function bind(i,t){ gl.activeTexture(gl.TEXTURE0+i); gl.bindTexture(gl.TEXTURE_2D,t); return i; }
function img(name){ return new Promise(function(ok,no){ var i=new Image(); i.onload=function(){ (i.decode?i.decode():Promise.resolve()).then(function(){ ok(i); },function(){ ok(i); }); }; i.onerror=function(){ no(new Error("img "+name)); }; i.src=BASE+name+VQ; }); }
/* one tiling noise picture shared by the scenes: two cloudy layers, one wispy, one grain */
var NT=null; function noise(){ if(NT) return NT; var n=256, a=new Uint8Array(n*n*4), r=rng(77), ch=function(cells,oct,ridge){ var o=new Float32Array(n*n), amp=1, tot=0; for(var k=0;k<oct;k++){ var c=cells<<k, g=new Float32Array(c*c*2); for(var i=0;i<c*c;i++){ var an=r()*6.2832; g[i*2]=M.cos(an); g[i*2+1]=M.sin(an); }
    for(var y=0;y<n;y++){ var fy=y*c/n, Y=fy|0, v=fy-Y, sv=v*v*v*(v*(v*6-15)+10), Y1=(Y+1)%c; for(var x=0;x<n;x++){ var fx=x*c/n, X=fx|0, u=fx-X, su=u*u*u*(u*(u*6-15)+10), X1=(X+1)%c, p=(Y*c+X)*2, p1=(Y*c+X1)*2, p2=(Y1*c+X)*2, p3=(Y1*c+X1)*2;
      var A=g[p]*u+g[p+1]*v, B=g[p1]*(u-1)+g[p1+1]*v, C=g[p2]*u+g[p2+1]*(v-1), E=g[p3]*(u-1)+g[p3+1]*(v-1), z=lerp(lerp(A,B,su),lerp(C,E,su),sv)*1.45; o[y*n+x]+=amp*(ridge?1-M.abs(z)*2:z); } } tot+=amp; amp*=.52; } for(var j=0;j<n*n;j++) o[j]=ridge?o[j]/tot:o[j]/tot*.95+.5; return o; };
  var R=ch(4,6),G=ch(7,5),B=ch(5,5,true); for(var i=0;i<n*n;i++){ a[i*4]=clamp(R[i],0,1)*255; a[i*4+1]=clamp(G[i],0,1)*255; a[i*4+2]=clamp(B[i],0,1)*255; a[i*4+3]=r()*255; } return NT=tex({data:a,w:n,h:n},{rep:true}); }

var SC={};

/* ---------------- globe: the Earth at night. It turns slowly while you think, then spins round to the answer,
   and the country rises out of the map. Only the latest answer is lit: the one before fades out as the globe turns away ---------------- */
SC.globe=(function(){ var P,L,R,X,TL,TH, vb,ib,lb,rb,sb, C=3.4, H=1/C, land={}, arcs=[], geo=[], nSeg=0, cen={TV:[179.2,-8.5],VA:[12.45,41.9]};
  var g={lam:-8,phi:20,fl:-8,fp:20,tl:0,tp:0,t0:-99,dur:.8,z:1,zf:1,zt:1,done:[],from:null,b:1,trips:[],pin:null};
  var D2R=M.PI/180, uv=function(lo,la){ var c=M.cos(la*D2R); return [c*M.sin(lo*D2R),M.sin(la*D2R),c*M.cos(lo*D2R)]; };
  var FS=HEAD+"uniform vec2 uC;uniform float uFo,uCa,uRise;uniform vec3 uL;uniform mat3 uM;uniform vec4 uG;uniform vec3 uGc;\n"+
  "vec3 star(vec2 q){vec3 c=vec3(0.);for(int k=0;k<2;k++){float s=k==0?38.:21.;vec2 g=q*s+float(k)*17.3,i=floor(g);vec2 r=h2(i+2.7);vec2 o=g-i-.2-r*.6;float b=h1(i+5.1);if(b>.62){float m=pow(b,9.);c+=mix(vec3(.65,.78,1.),vec3(1.,.88,.74),r.x)*m*(.75+.25*sin(uT*(.7+2.*r.y)+r.x*30.))*(exp(-dot(o,o)/.0008)+.10*m*exp(-dot(o,o)/.008));}}return c;}\n"+
  "void main(){vec2 p=(F.xy-uC)/uFo;vec3 d=normalize(vec3(p,-1.)),o=vec3(0.,0.,uCa);float b=dot(o,d),k=uCa*uCa-1.,q=b*b-k;vec3 c=vec3(.0013,.0016,.0030)*(1.3-F.y/uR.y*.6);\n"+
  " vec3 m=o-d*b;float rm=length(m);vec3 mn=m/rm;float side=smoothstep(-.75,.95,dot(mn,uL)),al=max(rm-1.,0.);\n"+
  " if(q<0.){c+=star(F.xy/uR.y*vec2(1.)+.2)*(1.-exp(-al*9.));float e1=exp(-al/.011),e2=exp(-al/.050),e3=exp(-al/.19);vec3 cool=vec3(.10,.30,.72),hot=vec3(1.,.50,.17);\n"+
  "  float hs=pow(max(dot(mn,uL),0.),14.);c+=cool*(e1*.80+e2*.20+e3*.022)*(.14+.86*side)+mix(cool,hot,.88)*(e1*1.3+e2*.55+e3*.17)*hs*(.9+.6*uRise)+vec3(1.,.84,.62)*e1*hs*hs*1.8;}\n"+
  " else{vec3 n=o+d*(-b-sqrt(q));float mu=dot(n,-d),df=dot(n,uL);c=mix(vec3(.0020,.0032,.0066),vec3(.0058,.0120,.0250),smoothstep(-.25,.85,df));vec3 hv=normalize(uL-d);c+=vec3(.16,.22,.34)*pow(max(dot(n,hv),0.),30.)*.16+vec3(1.,.60,.30)*pow(max(dot(n,hv),0.),240.)*.16;\n"+
  "  vec3 w=n*uM;float lo=atan(w.x,w.z)*3.8197,la=asin(clamp(w.y,-1.,1.))*3.8197;vec2 gr=abs(fract(vec2(lo,la)+.5)-.5);float pw=1.9/uFo*uCa/max(mu,.12);float ln=max(smoothstep(pw,0.,gr.x/3.8197*sqrt(max(1.-w.y*w.y,.02))),smoothstep(pw,0.,gr.y/3.8197));c+=vec3(.10,.16,.26)*ln*.055*smoothstep(0.,.4,mu);\n"+
  "  float rim=pow(1.-mu,3.2);float hs=pow(max(dot(mn,uL),0.),10.);c+=vec3(.045,.15,.40)*rim*(.10+.80*side)+vec3(1.,.48,.17)*pow(1.-mu,5.)*hs*1.0;c+=uGc*uG.w*exp(-pow(acos(clamp(dot(n,uG.xyz),-1.,1.))/.24,2.))*.034;}\n"+
  " gl_FragColor=vec4(enc(c),1.);}";
  var VC="uniform mat3 uM;uniform vec2 uC,uR2;uniform float uFo,uCa;vec4 pj(vec3 w){float k=uCa-w.z;vec2 s=(uC+uFo*w.xy/k)/uR2*2.-1.;return vec4(s*k,(k-uCa+1.4)/3.*k*.98,k);}\n";
  /* land, and the raised countries */
  var LV="precision highp float;attribute vec3 a;uniform float uH;"+VC+"varying vec3 vG,vN;varying float vU;void main(){vec3 n=normalize(a);vU=length(a)-1.;vec3 w=uM*n;vG=n;vN=w;gl_Position=pj(w*(1.0008+uH*step(-.05,vU)));if(w.z<1./uCa-.10)gl_Position=vec4(2.,2.,2.,1.);}";
  var LF=HEAD+"uniform sampler2D uTL,uTH;uniform vec3 uL,uK;uniform float uCa,uKa,uSide,uSw,uDay;uniform mat3 uM;uniform vec4 uG;uniform vec3 uGc;varying vec3 vG,vN;varying float vU;\n"+
  "float ht(vec2 u){return texture2D(uTH,u).r;}\nvoid main(){vec3 n=normalize(vN),g=normalize(vG);if(n.z<1./uCa-.015)discard;vec2 u=vec2(atan(g.x,g.z)*.15915494+.5,.5-asin(clamp(g.y,-1.,1.))*.31830989);float e=.00075;float h=ht(u),hx=ht(u+vec2(e,0.))-ht(u-vec2(e,0.)),hy=ht(u-vec2(0.,e*2.))-ht(u+vec2(0.,e*2.));\n"+
  " vec3 E=normalize(vec3(g.z,0.,-g.x)+1e-5),N=cross(g,E);vec3 b=normalize(uM*normalize(g-(hx*E+hy*N)*2.6));vec3 vd=normalize(vec3(-n.xy*0.,1.)*uCa-n);float mu=max(dot(n,vd),0.);float df=dot(b,uL),dn=dot(n,uL);\n"+
  " vec3 c;if(uKa>0.){float top=step(-.05,vU)*(1.-uSide);float sw=exp(-pow((dot(g,vec3(.5,.7,.5))*2.2-uSw)*3.,2.));c=uK*(.50+.42*smoothstep(-.4,.9,df)+.22*h+clamp((df-dn)*.42,-.22,.35))+vec3(1.,1.,.92)*sw*.30;c=mix(uK*.10,c,mix(smoothstep(-.8,.0,vU*18.),1.,1.-uSide));gl_FragColor=vec4(enc(c),uKa);return;}\n"+
  " vec3 lo=vec3(.0135,.0118,.0118),hi=vec3(.082,.058,.043);c=mix(lo,hi,smoothstep(.02,.75,h));float day=smoothstep(-.35,.80,dn);c*=.70+1.9*day*clamp(.55+(df-dn)*2.6+.35*df,0.,2.);c+=c*(df-dn)*1.6*(.35+.65*day);\n"+
  " float li=texture2D(uTL,u).r;li=li*li*1.75+li*.14;c+=vec3(1.,.54,.20)*li*(1.10-.72*day)*smoothstep(.0,.30,mu)+vec3(1.,.86,.62)*smoothstep(.45,1.,li)*.55*(1.-.6*day);\n"+
  " float side=smoothstep(-.75,.95,dot(normalize(vec3(n.xy,0.)),uL));c+=vec3(.045,.14,.36)*pow(1.-mu,3.)*(.10+.80*side);c+=uGc*uG.w*exp(-pow(acos(clamp(dot(n,uG.xyz),-1.,1.))/.22,2.))*.050;gl_FragColor=vec4(enc(c),1.);}";
  /* borders and flight paths: ribbons with the same width everywhere */
  var RV="precision highp float;attribute vec3 a,b;attribute vec3 s;uniform float uH,uWd;"+VC+"varying float vE,vA,vZ;void main(){vec3 A=uM*a,B=uM*b;float la=length(a),lb=length(b);A*=1.0016+uH;B*=1.0016+uH;vec4 p=pj(A),q=pj(B);vec2 d=(q.xy/q.w-p.xy/p.w)*uR2;float L=length(d);d=L>1e-4?d/L:vec2(1.,0.);vec2 n=vec2(-d.y,d.x);vec4 r=mix(p,q,s.x);r.xy+=(n*s.y*(uWd+1.)+d*(s.x*2.-1.)*uWd*.4)/uR2*r.w;gl_Position=r;vE=s.y*(uWd+1.);vA=s.z;vec3 W=mix(A/max(la,.001),B/max(lb,.001),s.x);float al=mix(la,lb,s.x);vZ=W.z/(1.0016+uH)+(al-1.)*2.6;}";
  var RF=HEAD+"uniform vec3 uK;uniform float uKa,uWd,uCa,uPg,uFly;varying float vE,vA,vZ;void main(){float a=clamp(uWd+.5-abs(vE),0.,1.)*smoothstep(1./uCa-.01,1./uCa+.17,vZ);if(uFly>.5){if(vA>uPg)discard;a*=(.30+.70*smoothstep(uPg-.45,uPg,vA));}a*=uKa;gl_FragColor=vec4(uK*a,a);}";
  function read(buf){ var u=new Uint8Array(buf), i=0, V=function(){ var n=0,s=0,c; do{ c=u[i++]; n|=(c&127)<<s; s+=7; }while(c&128); return n; }, Z=function(){ var n=V(); return n&1?-(n+1)/2:n/2; }, Q=360/16384, na=V(); arcs=[]; for(var a=0;a<na;a++){ var n=V(),x=0,y=0,p=[]; for(var k=0;k<n;k++){ x+=Z(); y+=Z(); p.push([x*Q-180,y*Q-90]); } arcs.push({p:p,n:0}); }
    var nc=V(), out=[]; for(var c=0;c<nc;c++){ var id=String.fromCharCode(u[i++],u[i++]), np=V(), ps=[]; for(var j=0;j<np;j++){ var nr=V(), rs=[]; for(var r=0;r<nr;r++){ var m=V(), ring=[], refs=[]; for(var t=0;t<m;t++){ var f=Z(), A=arcs[f<0?~f:f]; A.n++; refs.push(f<0?~f:f); var q=f<0?A.p.slice().reverse():A.p; ring=ring.concat(ring.length?q.slice(1):q); } ring.refs=refs; rs.push(ring); } ps.push(rs); } out.push({id:id,ps:ps}); } return out; }
  function build(cs){ geo=cs.map(function(c){ return {id:c.id,r:c.ps.map(function(p){ return p[0]; })}; }); var vx=[], ix=[], sv=[], si=[]; cs.forEach(function(c){ var i0=ix.length, s0=si.length, best=0, refs={}; c.ps.forEach(function(rs){ var fl=[], holes=[], base=vx.length/3, n=0; rs.forEach(function(r,k){ if(k) holes.push(n); for(var j=0;j<r.length-1;j++){ fl.push(r[j][0],r[j][1]); n++; } (r.refs||[]).forEach(function(q){ refs[q]=1; }); });
        var ar=0,mx=0,my=0,r0=rs[0]; for(var j=0;j<r0.length-1;j++){ var z=r0[j][0]*r0[j+1][1]-r0[j+1][0]*r0[j][1]; ar+=z; mx+=(r0[j][0]+r0[j+1][0])*z; my+=(r0[j][1]+r0[j+1][1])*z; } if(M.abs(ar)>best){ best=M.abs(ar); cen[c.id]=ar?[mx/(3*ar),my/(3*ar)]:r0[0]; c.size=M.sqrt(best/2)*D2R; }
        var tr=W.earcut?(W.earcut.default||W.earcut)(fl,holes.length?holes:null,2):[]; var pts=fl.slice(), mid={}, push=function(a,b){ var k=a<b?a+"_"+b:b+"_"+a; if(mid[k]!=null) return mid[k]; pts.push((pts[a*2]+pts[b*2])/2,(pts[a*2+1]+pts[b*2+1])/2); return mid[k]=pts.length/2-1; };
        /* big triangles are split so they follow the curve of the globe */
        var st_=[]; for(var t=0;t<tr.length;t+=3) st_.push([tr[t],tr[t+1],tr[t+2]]); while(st_.length){ var q=st_.pop(), d=function(a,b){ return M.max(M.abs(pts[a*2]-pts[b*2]),M.abs(pts[a*2+1]-pts[b*2+1])); }, e=[d(q[0],q[1]),d(q[1],q[2]),d(q[2],q[0])], w=e[0]>=e[1]&&e[0]>=e[2]?0:e[1]>=e[2]?1:2; if(e[w]>5.2){ var a=q[w],b=q[(w+1)%3],o=q[(w+2)%3],m=push(a,b); st_.push([a,m,o],[m,b,o]); } else ix.push(base+q[0],base+q[1],base+q[2]); }
        for(var v=0;v<pts.length;v+=2){ var u3=uv(pts[v],pts[v+1]); vx.push(u3[0],u3[1],u3[2]); }
        rs.forEach(function(r){ for(var j=0;j<r.length-1;j++){ var A=uv(r[j][0],r[j][1]),B=uv(r[j+1][0],r[j+1][1]),b0=sv.length/3; sv.push(A[0],A[1],A[2],B[0],B[1],B[2],A[0]*.9,A[1]*.9,A[2]*.9,B[0]*.9,B[1]*.9,B[2]*.9); si.push(b0,b0+1,b0+2,b0+1,b0+3,b0+2); } }); });
      land[c.id]={i0:i0,n:ix.length-i0,s0:s0,sn:si.length-s0,refs:Object.keys(refs),size:c.size||.02}; });
    /* the side walls share the land shader: their lower edge is stored just inside the globe */
    var nv=vx.length/3, V=new Float32Array(vx.concat(sv)), I=[]; for(var k=0;k<si.length;k++) I.push(si[k]+nv); var ext=gl.getExtension("OES_element_index_uint"), tot=ix.concat(I); land._s=ix.length; land._n=ix.length; land._t=ext?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT; land._b=ext?4:2;
    vb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bufferData(gl.ARRAY_BUFFER,V,gl.STATIC_DRAW); ib=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ext?new Uint32Array(tot):new Uint16Array(tot),gl.STATIC_DRAW);
    var rs=[]; var inner=[],coast=[]; arcs.forEach(function(a){ (a.n>1?inner:coast).push(a); }); inner.concat(coast).forEach(function(a){ a.s=rs.length/9; for(var j=0;j<a.p.length-1;j++) rib(rs,uv(a.p[j][0],a.p[j][1]),uv(a.p[j+1][0],a.p[j+1][1]),0,0); a.e=rs.length/9; }); land._in=inner.length?inner[inner.length-1].e:0; nSeg=rs.length/9; rb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,rb); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(rs),gl.STATIC_DRAW); }
  /* which country a point is in, or the nearest one if it falls just off the coast */
  function find(x,y){ var best="",bd=5; for(var i=0;i<geo.length;i++){ var g_=geo[i]; for(var j=0;j<g_.r.length;j++){ var r=g_.r[j],c=false; for(var a=0,b=r.length-1;a<r.length;b=a++) if((r[a][1]>y)!==(r[b][1]>y)&&x<(r[b][0]-r[a][0])*(y-r[a][1])/(r[b][1]-r[a][1])+r[a][0]) c=!c; if(c) return g_.id; } var q=cen[g_.id]; if(q){ var d=M.hypot((q[0]-x)*M.cos(y*D2R),q[1]-y); if(d<bd){ bd=d; best=g_.id; } } } return best; }
  function rib(o,A,B,ta,tb){ var q=[[0,-1,ta],[0,1,ta],[1,1,tb],[0,-1,ta],[1,1,tb],[1,-1,tb]]; for(var i=0;i<6;i++) o.push(A[0],A[1],A[2],B[0],B[1],B[2],q[i][0],q[i][1],q[i][2]); }
  function mat(){ var l=g.lam*D2R,p=g.phi*D2R,cl=M.cos(l),sl=M.sin(l),cp=M.cos(p),sp=M.sin(p); /* column-major */ return [cl,-sp*sl,cp*sl, 0,cp,sp, -sl,-sp*cl,cp*cl]; }
  function ribs(buf,first,n,u){ gl.useProgram(R.p); R.set(u); gl.bindBuffer(gl.ARRAY_BUFFER,buf); [["a",0],["b",12],["s",24]].forEach(function(x){ var l=gl.getAttribLocation(R.p,x[0]); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l,3,gl.FLOAT,false,36,x[1]); }); gl.drawArrays(gl.TRIANGLES,first,n); }
  function meshOn(u){ gl.useProgram(L.p); L.set(u); gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); var l=gl.getAttribLocation(L.p,"a"); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l,3,gl.FLOAT,false,0,0); }
  function off(){ for(var i=0;i<3;i++) gl.disableVertexAttribArray(i); }
  function trip(a,b){ var A=uv(a[0],a[1]),B=uv(b[0],b[1]),d=M.acos(clamp(A[0]*B[0]+A[1]*B[1]+A[2]*B[2],-1,1)); if(d<.03) return null; var n=56,o=[],q=[]; for(var i=0;i<=n;i++){ var t=i/n,k=M.sin((1-t)*d)/M.sin(d),j=M.sin(t*d)/M.sin(d),r=1+.004+M.sin(M.PI*t)*M.min(.17,d*.115); q.push([(A[0]*k+B[0]*j)*r,(A[1]*k+B[1]*j)*r,(A[2]*k+B[2]*j)*r]); } for(var m=0;m<n;m++) rib(o,q[m],q[m+1],m/n,(m+1)/n); var bf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,bf); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(o),gl.STATIC_DRAW); return {b:bf,n:o.length/9,t:T}; }
  var ez=function(x){ x=clamp(x,0,1); return x<.5?4*x*x*x:1-M.pow(-2*x+2,3)/2; };
  return {files:["earth-l.webp","earth-h.webp"], hd:2.2, busy:3.2,
    load:function(){ return Promise.all([W.earcut?1:new Promise(function(ok,no){ var s=D.createElement("script"); s.src=BASE+"earcut.js"+VQ; s.onload=ok; s.onerror=no; D.head.appendChild(s); }),fetch(BASE+"world.bin"+VQ).then(function(r){ if(!r.ok) throw new Error("map"); return r.arrayBuffer(); }).then(function(b){ land._cs=read(b); })]); },
    init:function(I){ P=prog(FS); L=prog(LF,LV); R=prog(RF,RV); TL=tex(I[0],{lum:true,repx:true}); TH=tex(I[1],{lum:true,repx:true}); build(land._cs); land._cs=null; },
    enter:function(){ g.done=[]; g.trips=[]; g.from=null; g.pin=null; g.t0=-99; g.z=g.zt=1; },
    hit:function(k,d){ var c=d&&d.c, q; if(c==="CN-TW") c="TW"; if(d&&d.lat!=null){ c=find(d.lng,d.lat); q=[d.lng,d.lat]; } else q=c&&cen[c]; if(!q) return; var s=land[c]?land[c].size:.02, dl=((q[0]-g.lam+540)%360+360)%360-180; g.fl=g.lam; g.fp=g.phi; g.tl=g.lam+dl; g.tp=clamp(q[1]-g.off,-78,78); g.t0=T; g.dur=.72+M.min(.35,(M.abs(dl)+M.abs(g.tp-g.fp))/500); g.zf=g.z; g.zt=clamp(.42/M.max(s,.16),1,st.w>st.h*.8?1.28:1.5); g.trips.forEach(function(t){ gl.deleteBuffer(t.b); }); g.trips=[]; if(g.from){ var tr=trip(g.from,q); if(tr){ tr.d=g.dur; g.trips.push(tr); } } g.from=q; g.done=g.done.filter(function(x){ return x.c!==c; }); g.done.forEach(function(x){ if(x.off==null) x.off=T; }); g.done.push({c:c,ok:k==="right",t:T+g.dur*.62}); g.pin={q:uv(q[0],q[1]),t:T+g.dur*.72,ok:k==="right",s:s}; g.hold=T+2.6; },
    step:function(dt){ if(g.done.length>1) g.done=g.done.filter(function(x){ return x.off==null||T-x.off<.5; }); var x=(T-g.t0)/g.dur; if(x<1){ var e=ez(x); g.lam=lerp(g.fl,g.tl,e); g.phi=lerp(g.fp,g.tp,e); g.z=lerp(g.zf,g.zt,e)*(1-.10*M.sin(M.PI*clamp(x,0,1))); } else { var hold=T<(g.hold||0); g.lam+=dt*(hold?1.2:4.2); if(!hold){ g.phi=lerp(g.phi,18,1-M.exp(-dt*.25)); g.z=lerp(g.z,1,1-M.exp(-dt*.9)); } else g.z+=dt*.012; } g.b=lerp(g.b,st.v&&st.v.nb&&T>(g.hold||0)-1.1?0:1,1-M.exp(-dt*5)); },
    draw:function(){ var w=st.w,h=st.h,wide=w>h*.8,free=h-st.bot,Rr,cx,cy; if(wide){ Rr=M.min(h*.47,w*.36); cx=lerp(w*.80,M.max(st.right,w*.55)*.5+w*.5,.6); cy=h*.60; g.off=2; } else { Rr=M.max(w*.66,h*.27); cx=w*.5; cy=M.max(st.bot+30+Rr,h*.80); var vis=(M.min(h,cy+Rr)-(cy-Rr)); g.off=M.asin(clamp((Rr-vis*.47)/Rr,-.2,.75))/D2R*.92; }
      var d=st.d, f=Rr*M.sqrt(C*C-1)*g.z, m=mat(), yy=(h-cy)*d+(wide?0:(1-g.z)*Rr*d*.72), U={uC:[cx*d,yy],uFo:f*d,uCa:C,uM:m,uR2:[cv.width,cv.height],uR:[cv.width,cv.height],uT:T}, Lv=[-.62,.70,.10]; var n=M.hypot(Lv[0],Lv[1],Lv[2]); Lv=Lv.map(function(v){ return v/n; });
      var pn=g.pin, gl_=pn?sstep(0,.4,T-pn.t)*(1-sstep(2.6,4.2,T-pn.t)):0, rot=function(v){ return [m[0]*v[0]+m[3]*v[1]+m[6]*v[2],m[1]*v[0]+m[4]*v[1]+m[7]*v[2],m[2]*v[0]+m[5]*v[1]+m[8]*v[2]]; }, OKC=[.045,.66,.17],NO=[1.,.27,.045], GC=pn&&pn.ok?[.10,.80,.28]:[1.,.36,.10], G=pn?rot(pn.q).concat(gl_):[0,0,1,0];
      full(P,{uC:U.uC,uFo:U.uFo,uCa:C,uM:m,uL:Lv,uG:G,uGc:GC,uRise:st.hit});
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); var LU={uL:Lv,uTL:bind(0,TL),uTH:bind(1,TH),uKa:0,uH:0,uSide:0,uG:G,uGc:GC,uSw:9}; for(var k in U) LU[k]=U[k]; meshOn(LU); gl.drawElements(gl.TRIANGLES,land._n,land._t,0);
      off(); var B={uK:[1.,.52,.27],uWd:.55*d,uH:0,uFly:0,uPg:1}; for(k in U) B[k]=U[k]; B.uKa=.40*g.b; if(g.b>.01) ribs(rb,0,land._in,B); B.uKa=.46; ribs(rb,land._in,nSeg-land._in,B);
      /* the latest answer, standing proud, and the one before it on its way out */
      gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); for(var i=0;i<g.done.length;i++){ var x=g.done[i], o=land[x.c]; if(!o) continue; var a=T-x.t, fo=x.off==null?1:1-sstep(0,.45,T-x.off); if(a<0||fo<=0) continue; var up=1-M.exp(-a*7)*M.cos(a*13), hh=.040*M.min(1,.6+o.size*2)*up*(1-.86*sstep(2.6,4.2,a))*fo, K=x.ok?OKC:NO;
        off(); LU.uK=K; LU.uKa=sstep(0,.12,a)*(1-.25*sstep(2.6,4.2,a))*fo; LU.uH=hh; LU.uSw=a*3.2-1.6; LU.uSide=1; meshOn(LU); if(hh>.006) gl.drawElements(gl.TRIANGLES,o.sn,land._t,(land._s+o.s0)*land._b); LU.uSide=0; L.set({uSide:0}); gl.drawElements(gl.TRIANGLES,o.n,land._t,o.i0*land._b);
        off(); gl.disable(gl.DEPTH_TEST); B.uK=x.ok?[.80,1.,.84]:[1.,.86,.74]; B.uKa=(.95-.55*sstep(2.6,4.2,a))*sstep(0,.2,a)*fo; B.uH=hh+.0006; B.uWd=.8*d; o.refs.forEach(function(q){ var A=arcs[q]; ribs(rb,A.s,A.e-A.s,B); }); gl.enable(gl.DEPTH_TEST); }
      gl.disable(gl.DEPTH_TEST); B.uH=0; for(i=0;i<g.trips.length;i++){ var t=g.trips[i], pr=clamp((T-t.t)/t.d*1.05,0,1), age=T-t.t; if(age>2.2) continue; B.uFly=1; B.uPg=ez(pr)+.001; B.uK=[1.,.80,.58]; B.uKa=.95*(1-sstep(1.3,2.2,age)); B.uWd=1.7*d; ribs(t.b,0,t.n,B); } off(); gl.disable(gl.BLEND); }
  }; })();


/* ---------------- running it ---------------- */
function boot(){ if(root) return; root=D.getElementById("qbg"); if(root) return; root=D.createElement("div"); root.id="qbg"; root.setAttribute("aria-hidden","true"); D.body.insertBefore(root,D.body.firstChild); }
function ctx(){ if(gl||dead) return !!gl; cv=D.createElement("canvas"); var o={alpha:false,antialias:false,depth:true,stencil:false,powerPreference:"low-power",preserveDrawingBuffer:!!W.__bgkeep,failIfMajorPerformanceCaveat:!W.__bgkeep}; gl=cv.getContext("webgl",o)||cv.getContext("experimental-webgl",o);
  if(!gl){ dead=true; return false; } var hp=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT); if(!hp||hp.precision<16){ dead=true; gl=null; return false; }
  quad=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,quad); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW); cv.addEventListener("webglcontextlost",function(e){ e.preventDefault(); dead=true; hide(); }); root.appendChild(cv); return true; }
function size(){ if(!cv) return; var w=W.innerWidth,h=W.innerHeight,d=M.min(W.devicePixelRatio||1,2); d=M.min(d,M.sqrt(1.9e6/(w*h)))*q; if(W.__bgdpr) d=W.__bgdpr; var a=M.round(w*d),b=M.round(h*d); if(cv.width!==a||cv.height!==b){ cv.width=a; cv.height=b; } st.w=w; st.h=h; st.d=a/w; }
function layout(l){ if(l) for(var k in l) st["_"+k]=l[k]; if(st._bot==null) return; var j=!st.bot; ["bot","top","left","right"].forEach(function(k){ if(st["_"+k]!=null&&j) st[k]=st["_"+k]; }); }
function step(dt){ T+=dt; var e=1-M.exp(-dt*3.2); ["bot","top","left","right"].forEach(function(k){ if(st["_"+k]!=null) st[k]=lerp(st[k],st["_"+k],e); }); st.p=lerp(st.p,st.pT,1-M.exp(-dt*(S&&S.pk||.9))); st.hit=M.max(0,st.hit-dt/(S&&S.hd||1.5)); st.miss=M.max(0,st.miss-dt/1.2); if(st.busy>0) st.busy-=dt; if(S&&S.step) S.step(dt); }
function paint(){ size(); gl.viewport(0,0,cv.width,cv.height); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); var h=st.hit; st.hit=h*h*(3-2*h); S.draw(); st.hit=h; }
function frame(t){ raf=0; if(!S||dead) return; raf=requestAnimationFrame(frame); var live=st.busy>0||st.hit>0, gap=t-last; if(gap<(live?12:st.v&&st.v.idle?120:30)) return; var dt=M.min(.1,gap/1000); last=t; try{ step(dt); paint(); }catch(e){ dead=true; hide(); return; }
  /* if the phone can't keep up, draw it smaller; if that isn't enough, leave a still picture */
  if(gap>(live?46:st.v&&st.v.idle?200:52)&&gap<500){ if(++slow>24){ slow=0; if(q>.55) q*=.75; else { cancelAnimationFrame(raf); raf=0; st.frozen=true; } } } else if(slow>0) slow-=.5; }
function settle(s){ for(var t=0;t<s;t+=1/30) step(1/30); paint(); }
function run(){ if(manual||raf||!S||dead||D.hidden||st.frozen) return; if(RM){ settle(3); return; } last=performance.now(); raf=requestAnimationFrame(frame); }
D.addEventListener("visibilitychange",function(){ if(D.hidden){ cancelAnimationFrame(raf); raf=0; } else run(); });
W.addEventListener("resize",function(){ if(S&&(RM||st.frozen)) try{ paint(); }catch(e){} });
var loaded={}, bad={}, want={}, seen="";
function take(){ if(want.p!=null) st.pT=want.p; st.v=want.v||null; }
function show(name,o){ want=o||{}; if(want.box) layout(want.box); var on=S&&S===SC[name];
  if(on){ take(); if(RM||st.frozen){ var k=JSON.stringify([want.p,want.v,want.box&&M.round(want.box.bot)]); if(k!==seen){ seen=k; st.p=st.pT; try{ settle(1.6); }catch(e){} } } }
  if(cur===name) return; cur=name; boot(); if(!want.box&&!st.bot) st.bot=W.innerHeight*.75;
  if(!SC[name]||!ctx()){ return; } var sc=SC[name]; (loaded[name]=loaded[name]||Promise.all((sc.files||[]).map(img)).then(function(I){ return sc.load?Promise.resolve(sc.load()).then(function(){ return I; }):I; }).then(function(I){ sc.init(I); })).then(function(){ if(cur!==name) return;
    var go=function(){ S=sc; take(); st.p=st.pT; st.hit=st.miss=0; if(st.frozen){ st.frozen=false; slow=0; q=.75; } if(sc.enter) sc.enter(); size(); run(); cv.style.opacity=1; root.classList.add("on"); D.documentElement.classList.add("qbg-on"); }; if(S&&S!==sc){ cv.style.opacity=0; setTimeout(function(){ if(cur===name) go(); },350); } else go(); }).catch(function(e){ W.__bgerr=W.__bgerr||String(e); loaded[name]=null; if((bad[name]=(bad[name]||0)+1)<3) setTimeout(function(){ if(cur===name) cur=""; },4000); }); }
function hide(){ cur=""; if(!root) return; root.classList.remove("on"); D.documentElement.classList.remove("qbg-on"); if(cv) cv.style.opacity=0; var s=S; setTimeout(function(){ if(!cur&&S===s){ S=null; cancelAnimationFrame(raf); raf=0; } },700); }
function hit(k,d){ if(!S) return; if(k==="right"){ st.hit=1; st.miss=0; } else if(k==="wrong"){ st.miss=1; st.hit=0; } st.busy=M.max(st.busy,S.busy||1.6); if(S.hit) S.hit(k,d); if(RM||st.frozen){ try{ settle(2); }catch(e){} } }
W.DougleBG={show:show,hide:hide,hit:hit,layout:layout,prog:function(p){ st.pT=p; },state:function(){ return {cur:cur,on:!!S,dead:dead,q:q,p:st.p,frozen:!!st.frozen,err:W.__bgerr||null}; },
  _man:function(v){ manual=v; if(v){ cancelAnimationFrame(raf); raf=0; } else run(); }, _step:function(dt){ if(S){ step(dt); paint(); } }, _adv:function(s){ if(!S) return; for(var t=0;t<s-1e-6;t+=1/50) step(1/50); paint(); }, _st:st, _sc:SC};
})();
