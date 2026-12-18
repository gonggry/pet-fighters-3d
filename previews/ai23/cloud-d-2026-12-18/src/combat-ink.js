import * as T from "three";

// Painted accents built from moving world-space triangles, not an image sheet.
// They never write simulation state. The opaque body naturally masks the rear halo;
// the front layer deliberately leaves the centre of the contact cue empty.
const palettes = [
  [0xff6c1c, 0xffc02d, 0xffffaa, 0x90391c], // citrus
  [0xf54f9c, 0xff9abe, 0xfff5e7, 0x86275e], // blossom
  [0x008e76, 0x41eaa5, 0xd1ffd2, 0x0d464a], // jade
  [0xdd2643, 0xff7b22, 0xffec71, 0x6d1e46], // fox fire
  [0xe77914, 0xffc836, 0xfff9c1, 0x82322b], // claw
  [0x337bfc, 0x71daff, 0xeeffff, 0x204e9e], // crystal
  [0x007ddc, 0x00efde, 0xe2ffff, 0x124e84], // tide
  [0x6742f6, 0xbc8cff, 0xfcf5ff, 0x38237a], // lightning
].map(row => row.map(c => new T.Color(c)));
const block = [0x136dd4,0x56dfff,0xf0ffff,0x164f87].map(c=>new T.Color(c));
const parry = [0x069a96,0x3dffcd,0xeaedff,0x174d65].map(c=>new T.Color(c));
const ember = [0xee3a24,0xffac24,0xffffcc,0x833128].map(c=>new T.Color(c));
// Per-ridge thermal colours: cardinal aura, amber body, near-white heart, aubergine vapor.
const foxTorch=[0xf43938,0xff8a1f,0xfff0ad,0x772536].map(c=>new T.Color(c));
const foxCinder=[0xb22c43,0xf86f35,0xffd66e,0x683344].map(c=>new T.Color(c));
const foxBands=[[-1.26,3,.015],[-.70,0,.82],[-.08,1,.94],[.30,2,.95],[1.06,3,.014]];
const foxLean=[[-1.14,3,.02],[-.09,1,.94],[1,0,.02]];
const solePalette=[0xb3835b,0xe2bc89,0xffefd0,0x634130].map(c=>new T.Color(c));
const {sin,cos,PI,min,max} = Math, turn=PI*2;
const sat = x=>max(0,min(1,x));
const out = t=>1-(1-sat(t))**3;
const smooth = t=>{ t=sat(t);return t*t*(3-2*t); };
const CAP=12288; // hard bound across four fighters, six shots and the event pool

export function combatAccents(scene) {
  const g=new T.BufferGeometry();
  const position=new T.BufferAttribute(new Float32Array(CAP*3),3).setUsage(T.DynamicDrawUsage);
  const color=new T.BufferAttribute(new Float32Array(CAP*4),4).setUsage(T.DynamicDrawUsage);
  g.setAttribute("position",position); g.setAttribute("color",color);
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({
    transparent:true, vertexColors:true, depthWrite:false, forceSinglePass:true,
    side:T.DoubleSide, toneMapped:false,
  }));
  mesh.name="Combat ink";
  mesh.visible=false;
  mesh.frustumCulled=false;
  mesh.renderOrder=3;
  scene.add(mesh);
  let n=0, originX, originY, z, facing, size, weight, slope, ink, lean;
  // Four seats, six pair checks, reused buffers. No match state or persistent
  // latch: rollback and replay get the same result for the same rendered frame.
  const centers = new Float32Array(4), live = new Float32Array(4);
  const heights = new Float32Array(4), pressure = new Float32Array(4);
  let interfere=0;
  function findCrowd(game,sub) {
    pressure.fill(0);
    if(game?.p.length!==4)return pressure;
    for(let i=0;i<4;i++){
      const p=game.p[i],t=p.len-p.left+sub;
      live[i]=p.hp>0 && p.act==="super"
        ? smooth((t-5)/8)*(1-smooth((t-46)/8)):0;
      const sweep=smooth((t-26)/8)*(1-smooth((t-43)/10));
      centers[i]=p.x+p.dir*.34*sweep;
      heights[i]=p.y;
    }
    for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){
      if(!live[i]||!live[j])continue;
      // Smooth local falloff around the shared screen-space danger lane.
      // Solos, separate lanes and vertical separation stay exactly as authored.
      const dx=Math.abs(centers[i]-centers[j]),dy=Math.abs(heights[i]-heights[j]);
      const s=live[i]*live[j]*(1-smooth((dx-1.32)/2.03))*(1-smooth((dy-.45)/1.62));
      pressure[i]=max(pressure[i],s);
      pressure[j]=max(pressure[j],s);
    }
    return pressure;
  }


  function origin(x,y,plane,offset,d,scale,palette,alpha) {
    originX=x; originY=y+offset*slope; z=plane+offset;
    facing=d; size=scale; ink=palette; weight=alpha;
    if (!interfere) return;
    const originalZ=z;
    const tall=y>.37;
    // When two ult silhouettes share a lane, the big shape belongs to the
    // rear. Seat ±.78 and resting actor depth are both ahead of this layer.
    // Low strokes still give a direction and a contact patch on the ground.
    if (tall) z-=max(0,z+1.29)*interfere;
    else if (offset>.36) z-=min(.20,offset)*interfere;
    originY+=(z-originalZ)*slope;
    weight*=1-interfere*(tall?(offset>0?.45:.32):.51);
    if(tall && offset>0) size*=1-.072*interfere;

  }
  function v(x,y,key,a) {
    const c=ink[key];
    position.setXYZ(n, originX+x*size*facing, originY+y*size,z);
    color.setXYZW(n++,c.r,c.g,c.b,sat(a*weight));
  }
  // Two different facets: a narrow, hot leading lip and a trailing colour plane.
  function fleck(x,y,a,len,w,alpha=1,back=0,light=2) {
    if(n+6>CAP || alpha<=.005 || len<=.001 || w<=.001)return;
    const dx=cos(a), dy=sin(a);
    const ax=x-dx*len*.58, ay=y-dy*len*.58, bx=x+dx*len*.42, by=y+dy*len*.42;
    v(ax,ay,back,.53*alpha);v(x-dy*w,y+dx*w,back,alpha);v(bx,by,1,alpha);
    v(ax,ay,1,.14*alpha);v(x+dy*w,y-dx*w,light,alpha);v(bx,by,light,alpha);
  }
  function glint(x,y,a,r,alpha) {
    fleck(x,y,a,r*2,r*.16,alpha,1,2);
    fleck(x,y,a+PI/2,r*1.39,r*.13,alpha,1,2);
  }
  // Tapered brush segment along an ellipse. A leading ivory seam cuts the
  // warm/cold colour bands, so the same stroke reads on snow or at night.
  function curl(x,y,rx,ry,start,span,width,alpha,steps,hot=true) {
    const rows=hot&&!lean?2:1;
    if(n+steps*rows*6>CAP || alpha<=.008 || width<.001)return;
    let x0=0,y0=0,nx=0,ny=0;
    for(let i=0;i<=steps;i++) {
      const u=i/steps, a=start+span*u, dx=cos(a), dy=sin(a);
      const taper=sin(PI*u)*(.48+.93*u), w=width*taper;
      const x1=x+rx*dx,y1=y+ry*dy,wx=w*dx,wy=w*dy;
      if(i) {
        v(x0-nx,y0-ny,0,alpha*.16);v(x0+nx*.55,y0+ny*.55,1,alpha);
        v(x1+wx*.55,y1+wy*.55,1,alpha);
        v(x0-nx,y0-ny,0,alpha*.16);v(x1+wx*.55,y1+wy*.55,1,alpha);
        v(x1-wx,y1-wy,0,alpha*.16);
        if(rows===2) {
          v(x0+nx*.55,y0+ny*.55,2,alpha);v(x0+nx,y0+ny,2,alpha*.28);
          v(x1+wx,y1+wy,2,alpha*.28);
          v(x0+nx*.55,y0+ny*.55,2,alpha);v(x1+wx,y1+wy,2,alpha*.28);
          v(x1+wx*.55,y1+wy*.55,2,alpha);
        }
      }
      x0=x1;y0=y1;nx=wx;ny=wy;
    }
  }
  function lightning(x,y,a,r,alpha) {
    const c=cos(a)*r,s=sin(a)*r;
    for(let i=0;i<3;i++) {
      const m=(i-1)*.34, q=(i===1?-.3:.36);
      fleck(x+c*m,y+s*m,a+q,r*.51,r*.079,alpha);
    }
  }
  function signature(id,x,y,a,r,alpha) {
    if(id===0) {
      // Sun wedges + small white glint.
      fleck(x,y,a,.41*r,.088*r,alpha);
      if(!lean)glint(x+.19*r*cos(a),y+.19*r*sin(a),a,.077*r,alpha);
    } else if(id===1) {
      // Split, faceted petal.
      for(const s of [-1,1])fleck(x-s*.035*r*sin(a),y+s*.035*r*cos(a),a+s*.25,.31*r,.063*r,alpha);
    } else if(id===2) {
      fleck(x,y,a+.49,.52*r,.048*r,alpha,3,1);
      fleck(x-.06*r*cos(a),y-.06*r*sin(a),a-.25,.31*r,.046*r,alpha);
    } else if(id===3) {
      fleck(x,y,a+.5,.62*r,.072*r,alpha);
      fleck(x-r*.09*cos(a),y-r*.09*sin(a),a+.85,.43*r,.048*r,alpha);
    } else if(id===4) {
      for(let j=-1;j<=1;j++)fleck(x-j*.082*r*sin(a),y+j*.082*r*cos(a),a,.49*r,.033*r,alpha);
    } else if(id===5) {
      fleck(x,y,a,.63*r,.088*r,alpha);
      for(const s of [-1,1])fleck(x-s*r*.057*sin(a),y+s*r*.057*cos(a),a+s*.68,.27*r,.039*r,alpha,1,2);
    } else if(id===6) {
      curl(x,y,.15*r,.12*r,a-2.46,3.2,.05*r,alpha,lean?5:9,false);
      fleck(x+.15*r*cos(a),y+.12*r*sin(a),a+1.06,.18*r,.043*r,alpha);
    } else lightning(x,y,a,.53*r,alpha);
  }
  function collision(f,u) {
    const cue=f.cue, shape=cue.shape;
    const guard=shape===2||shape===3, special=shape===3||shape===4||shape===5;
    const big=cue.scale>=.7, arc=shape===1;
    const power=out(u/.88), fade=1-smooth((u-.3)/.67);
    if(fade<=.005)return;
    const d=f.direction*(guard?-1:1);
    const palette=shape===2?block:shape===3?parry:shape===5?palettes[7]:ember;
    origin(f.x,f.y,f.z,1.025,d,cue.scale*(lean?.86:1),palette,fade);
    if(guard) {
      // Reflect energy back toward the attacker instead of using hit rays.
      const r=.63+.41*power;
      curl(0,0,r,r*.96,-1.32,2.64,.074,.85,lean?8:13);
      if(shape===3) {
        // The confirmed return glyph is the hero. Two short deflection
        // trails stay on the attack side below face height; no six-point halo.
        for(let j=0;j<2;j++){
          const a=-.38+.60*j, d=.34+.64*power;
          fleck(d*cos(a),-.15+d*sin(a),a,.20+.085*(1-u),.031,.78,1,2);
        }
      }
      return;
    }
    const count=lean?(big?4:2):big?9:4;
    const r=.38+(big?.94:.72)*power;
    for(let j=0;j<count;j++) {
      const a=(j/(count-1)-.5)*(big?3.16:2.81)+cue.tilt+sin(32.1*j)*.12;
      const radius=r*(.73+.27*cos(j*2.2));
      const x=cos(a)*radius,y=sin(a)*radius-.18*u*u;
      const len=(big?.64:.43)*(1.05-.68*u)*(.9+.25*cos(j*4.6));
      if(shape===4)fleck(x,y,a+1.8*u,len*.68,.09,1,3,2);
      else if(shape===5)lightning(x,y,a,len,.96);
      else fleck(x,y,a,len,big?.047:.036,.94,0,2);
      if(!lean && j%3===1)glint(x-.17,y+.08,a+.16,.096,.91);
    }
    if(big) {
      const rad=.4+power*.68;
      curl(0,0,rad*.88,rad,arc?-1.67:-1.29,arc?2.11:2.64,.103,.92,lean?8:14);
      if(!lean)curl(0,0,rad*1.07,rad*1.09,1.98+u,1.88,.048,.74,11,false);
    }
  }
  function launch(f,u) {
    const id=f.pet, boost=f.ultimate;
    if(id===3&&boost)return foxLaunch(f,u);
    const reach=out(u), fade=1-smooth((u-.26)/.72);
    if(fade<=.005)return;
    const scale=(boost?1.08:f.wave?.87:.57)*(lean?.77:1);
    origin(f.x,f.y,f.z,.57,f.direction,scale,palettes[id],fade);
    const rad=.26+.63*reach;
    curl(-.28,-.04,rad,rad*1.06,-1.32,2.78,.096,.98,lean?10:15);
    const count=lean?3:boost?7:5;
    for(let j=0;j<count;j++) {
      const a=(j/(count-1)-.5)*2.61;
      signature(id, -.24+cos(a)*rad*1.23, sin(a)*rad*1.16, a, .94-.3*u,.94);
    }
  }
  // Ice: a dark foot, a luminous opposing facet and a thin specular cap.
  // All vertices use the shared combat-ink buffer, never another mesh.
  function prism(x,y,axis,height,radius,strength) {
    if (height<.012 || radius<.006 || n+27>CAP) return;
    const c=cos(axis), s=sin(axis);
    function p(u,w,k,opacity) {
      v(x+c*u*height-s*w*radius,y+s*u*height+c*w*radius,k,opacity*strength);
    }
    p(0,0,3,.03); p(.67,1,0,.78); p(.78,.08,2,.96);
    p(0,0,3,.03); p(.78,.08,2,.96); p(.64,-1,0,.94);
    p(.67,1,0,.78);p(1,0,2,.97);p(.78,.08,2,.96);
    p(.64,-1,0,.94);p(1,0,2,.97);p(.78,.08,1,.76);
    p(.04,0,1,.04);p(.68,.92,2,.86);p(.67,1,2,1);
    p(.04,0,3,.04);p(.64,-1,3,.9);p(.64,-.82,1,.82);
    p(.64,-1,1,.9);p(.67,.97,2,.93);p(.7,.55,2,1);
    p(.67,.91,1,.93); p(1,0,2,1);p(.67,1.1,2,1);
    p(.78,.08,2,.8);p(.68,.18,2,1);p(.18,0,1,.27);
  }
  function iceBloom(p,plane,charge,u,fade) {
    const shrink=lean?.78:1;
    // The six branches hold in space, freeze inward and then split on impact.
    const pump=charge?smooth(u):out(u);
    const radius=charge?1.44-.22*pump:1.05+.65*pump;
    origin(p.x,p.y+1.29,plane,-.83,p.dir,shrink,palettes[5],fade*.96);
    for(let j=0;j<6;j++) {
      const a=(j+.5)*PI/3+(charge?.16*(1-pump):-.14*pump);
      const x=cos(a),y=sin(a),r=radius*(j%2?.97:1);
      const arc=a+PI/6;
      const height=charge?.52+.24*smooth((u-.1*(j%3))/.36):.80-.28*u;
      const t=r-height*.55;
      prism(t*x,t*y,a,height,.126+.042*(j%2),.98);
      fleck(.862*r*cos(arc),.862*r*sin(arc),arc+PI/2,r*.86,.028,.92,1,2);
      if (!lean) {
        // Short mirrored needles give every branch a forked frost silhouette.
        const at=r-.12;
        for(let d=-1;d<=1;d+=2) {
          prism(at*x,at*y,a+d*.81,height*.49,.068,.83);
          fleck(x*(r+.24)-y*.19*d,y*(r+.24)+x*.19*d,a+d*.37,.192,.021,.84,1,2);
        }
        glint(x*(t+height*.74),y*(t+height*.74),.19+u,.08+.062*(.5+.5*cos(8*u+j*2.2)),.95);
      }
    }
    if(p.y>=.08) return;
    // A frost bed gathers beside the feet. The spear wave comes from below,
    // and is staggered spatially rather than replaying a radial charge ring.
    origin(p.x,.074,plane,-.64,p.dir,shrink,palettes[5],fade);
    for(let i=0;i<(lean?4:8);i++) {
      const j=i%4, side=i<4?1:-1;
      const q=charge?smooth((u-.055*j)/.42):smooth((u-.057*j+.12)/.21);
      const h=q*(charge?.41+.19*sin(2.8*j+.82):1.04+.38*sin(2.41*j+1));
      const x=side*(.46+.27*j)+(charge?0:.74*pump);
      prism(x,.026,PI/2-side*(.30+.15*j),h,.113+.04*q,.90);
      if(!lean)glint(x+.11*side,.140+.22*q,.3,.080,.72);
    }
  }
  // Tide: an animated 3-band ribbon. Variable width with a sharp foam lip.
  // The centreline turns back on itself, deliberately unlike the ice branches.
  function breaker(side,bx,by,r,twist,amp,alpha,steps) {
    const rows=lean?2:3;
    if(n+steps*rows*6>CAP)return;
    let ox=0,oy=0,px=0,py=0;
    for(let i=0;i<=steps;i++) {
      const u=i/steps, a=-1.76+u*5.07+twist;
      const rr=r*(1-.79*u*u);
      const x=bx+side*(rr*cos(a)+.23*u);
      const y=by+rr*sin(a)*.9+.21*u;
      const w=amp*(.11+sin(PI*u)**.72)*(1.04-.48*u);
      const nx=side*w*cos(a), ny=w*sin(a);
      if(i)for(let band=0;band<rows;band++) {
        const from=band===0?-1.20:band===1?.19:.68;
        const to=band===0?.19:band===1?(lean?1:.68):1;
        const tone=band===0?3:1, hi=band===0?0:band===1&&!lean?1:2;
        const a0=(band===0?.02:band===1?.60:.83)*alpha, a1=(band===0?.64:band===1?.85:1)*alpha;
        v(ox+px*from,oy+py*from,tone,a0);v(x+nx*from,y+ny*from,tone,a0);v(x+nx*to,y+ny*to,hi,a1);
        v(ox+px*from,oy+py*from,tone,a0);v(x+nx*to,y+ny*to,hi,a1);v(ox+px*to,oy+py*to,hi,a1);
      }
      ox=x;oy=y;px=nx;py=ny;
    }
  }
  function tideBreaker(p,plane,charge,u,fade) {
    const pump=charge?smooth(u):out(u);
    const sc=lean?.78:1;
    // Front breaker starts first and the short countercurrent travels later.
    origin(p.x,p.y+1.07,plane,-.82,p.dir,sc,palettes[6],fade);
    for(let side=-1;side<=1;side+=2) {
      const ahead=side===1;
      const r=(ahead?.88:.67)*(charge?.77+.30*sin(PI*u):.74+.49*pump);
      const x=side*(.76+.13*sin(PI*u))+(charge?0:.88*pump);
      const y=(ahead?-.13:-.29)+.07*sin(u*9+side*1.1);
      const roll=.38*u+(ahead?0:-.19);
      breaker(side,x,y,r,roll,.195,1,lean?16:32);
      if(!lean) {
        curl(x,y+.055,r*.97,r*.99,ahead?.09:PI-.09,side*1.93,.04,.82,14,false);
        curl(x,y+.08,r*1.17,r*1.08,ahead?-.49:PI+.49,side*1.54,.04,.8,12,false);
        for(let j=0;j<7;j++) {
          const t=(.133*j+u*.95+.17*(side+1))%1;
          const a=.24+j*.375+.23*u;
          const dx=x+side*(r+.26*t)*cos(a)+.21*t;
          const dy=y+.20+r*.90*sin(a)+.35*sin(PI*t)-.18*t;
          const l=.036+.062*sin(PI*t),visibility=sin(PI*t);
          fleck(dx,dy,a+.7,l*1.45,l*.44,visibility,1,2);
          if(j%2===0)glint(dx+.014,dy+.021,a,l*.58,visibility);
        }
      }
    }
    if(p.y>=.08)return;
    origin(p.x,.105,plane,.26,p.dir,sc,palettes[6],fade);
    for(let j=0;j<(lean?1:3);j++) {
      const r=charge?1.2+.16*j:1.07+.92*pump+.14*j;
      curl(charge?0:.37*pump,.045*j,r,.12+.047*j,PI+.44*u+.24*j,3.17,.107-.017*j,.86,lean?11:20);
    }
  }
  // Fox-fire: three bent flames, not three copies of a ring. The hot ridge
  // has two narrow stops so it reads as heat, with dark vapor on either side.
  function flame(x,y,dx,dy,bend,width,heat,alpha,steps) {
    const bands=lean?2:4;
    if(n+steps*bands*6>CAP||alpha<=.012||width<=.002)return;
    const len=Math.hypot(dx,dy)||1, nx=-dy/len,ny=dx/len;
    let px=x,py=y,pw=0,pulse=0;
    for(let i=1;i<=steps;i++) {
      const s=i/steps, c=s*(1-s), bow=4*c*bend+sin(PI*s*2)*c*bend*.46 + sin(s*11.5-.30*heat)*c*.107;
      const qx=x+dx*s+nx*bow,qy=y+dy*s+ny*bow;
      const qw=width*(sin(PI*s)**.82)*(1.49-.97*s)*(1+.12*sin(7*s+heat*4));
      const lum=smooth(s/.16)*(1-smooth((s-.77)/.23))*(.76+.24*cos(s*4.2+heat*.8));
      for(let band=0;band<bands;band++) {
        const a=lean?foxLean[band]:foxBands[band], b=lean?foxLean[band+1]:foxBands[band+1];
        const ax=a[0],bx=b[0],ka=a[1],kb=b[1],va=a[2]*alpha,vb=b[2]*alpha;
        v(px+nx*pw*ax,py+ny*pw*ax,ka,pulse*va);v(qx+nx*qw*ax,qy+ny*qw*ax,ka,lum*va);v(qx+nx*qw*bx,qy+ny*qw*bx,kb,lum*vb);
        v(px+nx*pw*ax,py+ny*pw*ax,ka,pulse*va);v(qx+nx*qw*bx,qy+ny*qw*bx,kb,lum*vb);v(px+nx*pw*bx,py+ny*pw*bx,kb,pulse*vb);
      }
      px=qx;py=qy;pw=qw;pulse=lum;
    }
  }
  function foxSuper(p,plane,t) {
    if(t<0||t>51)return;
    const pre=t<29,u=pre?t/29:(t-29)/22;
    const sc=lean?.81:1;
    if(pre) {
      const swell=out(u), beat=.95+.05*cos(t*.33);
      const alpha=smooth(t/7)*(1-.30*smooth((t-25)/4));
      // Radial backlighting without a filled halo. Each prong bends
      // differently and the short forward one points at the danger lane.
      origin(p.x,p.y+.96,plane,-1.00,p.dir,sc,foxTorch,alpha);
      flame(-.43,-.60,-.87-.22*swell,1.73+.46*swell,-.79,.36*beat,t*.17,1,lean?14:26);
      flame(-.22,-.23,.56+.07*swell,1.89+.66*swell,.64,.33*beat,1+t*.14,.98,lean?14:27);
      flame(.54,-.62,1.16+.12*swell,1.67+.27*swell,.62,.28*beat,2+t*.13,.94,lean?12:23);
      if(!lean) {
        origin(p.x,p.y+.96,plane,-1.00,p.dir,sc,foxCinder,alpha*.75);
        flame(-.62,-.18,-1.11,1.59,-.36,.106,1+t*.1,.86,16);
        flame(.70,-.31,1.23,1.28,.34,.095,2+t*.1,.85,15);
        flame(-.93,.78,-.54,.81,-.34,.112,.3+t*.13,.90,13);
        flame(.79,.42,.67,.84,.15,.087,2+t*.13,.80,13);
      }
      if(p.y<.08){
        origin(p.x,.107,plane,-.30,p.dir,sc,foxCinder,alpha);
        curl(0,.035,1.49-.42*swell,.14,PI+.08,2.84,.062,.84,lean?11:20,false);
        if(!lean)curl(.13,.043,.91,.10,PI+.26,2.53,.035,.72,14,false);
      }
      return;
    }
    // Recover behind the caster: read as cooling debris, not a second attack.
    // Tiny sparks start at the base and follow bowed paths. No random churn.
    const remain=(1-smooth((u-.25)/.75));
    origin(p.x,p.y+.39,plane,.76,p.dir,sc,foxCinder,remain*.84);
    const count=lean?5:12;
    for(let j=0;j<count;j++){
      const b=j%3-1,q=sat(u*1.24-j*.028),r=.36+q*.83;
      const x=b*r+q*.26+sin(2.2+j*5)*(.27+.25*q);
      const y=-.08+.083*(j%4)+q*(1.12-.57*q)+.047*sin(8*q+j);
      const strength=(.45+.55*sin(PI*q+.19))*(1-.43*q);
      fleck(x,y,1.26+.29*b,.066+.131*(1-q),.024+.017*(1-q),strength,0,j%3===0?2:1);
    }
    if(p.y<.08) {
      origin(p.x,.158,plane,.66,p.dir,sc,foxCinder,remain*.91);
      flame(-.64,-.02,1.74,.071,.10,.105,0,.65,lean?8:17);
      flame(-.81,-.065,1.17,.079,.052,.032,2,.65,lean?7:13);
      if(!lean)flame(.32,-.041,.98,.045,.039,.027,2,.51,11);
    }
  }
  function foxLaunch(f,u) {
    // The launch event is simulation-confirmed. Ram's-horn-like tips fly
    // increasingly clear of the caster, while the hollow middle leaves the victim readable.
    const sweep=out(u),sc=lean?.75:1;
    const fade=(1-smooth((u-.19)/.51))*.97;
    origin(f.x-.18*f.direction,f.y-.60,f.z,-.42,f.direction,sc,foxTorch,fade);
    const lead=.16+.81*sweep;
    flame(-.14+lead,-.19,1.51+.38*sweep,.62,.37,.285,u*4,.98,lean?13:24);
    flame(-.49+lead,-.27,1.48+.27*sweep,.16,-.30,.206,1+u*4,.92,lean?10:21);
    flame(-.51+lead,.059,1.04+.11*sweep,.91,.32,.142,2+u*4,.85,lean?10:19);
    if(!lean)flame(-.42+lead,-.37,1.64,.06,-.037,.085,1+u*3,.76,15);
    // Low forward lips are the only bright foreground accent: the knees and
    // waist show direction; faces, shields and the central hit star stay separate.
    origin(f.x-f.direction*.62,f.y-.98,f.z,.73,f.direction,sc,foxTorch,fade*.96);
    flame(-.34+lead*.65,-.08,1.97+.56*sweep,.25,-.20,.235,1+u*5,.97,lean?12:25);
    flame(-.04+lead*.54,-.071,1.64+.36*sweep,.62,-.23,.107,2+u*5,.94,lean?9:18);
    if(!lean)flame(-.52+lead*.64,-.08,2.06+.45*sweep,.039,-.06,.049,3+u*5,.76,18);
    // Peel a few detached hot flecks away from the central trail, not radial stars.
    origin(f.x,f.y-.35,f.z,-.43,f.direction,sc,foxTorch,fade);
    for(let j=0;j<(lean?4:8);j++) {
      const q=j/(lean?3:7);
      const x=.53+sweep*.95+.41*q, y=(q-.52)*(.40+.31*sweep)+.08*sin(j*6+u);
      fleck(x,y,.31+(q-.5)*.95,(.21-.094*u)*(.71+.29*sin(j*3.2)),.021,1,1,2);
    }
  }
  function foxImpact(f,u) {
    // Only the first wave's actual, unguarded contact owns this short heat rim.
    // Later multi-hits retain the standard distinct contact cue; no cosmetic ghost hit.
    const shock=out(u/.65), settle=1-smooth((u-.13)/.73),sc=lean?.73:1;
    origin(f.x,f.y-.29,f.z,.68,f.direction,sc,foxTorch,settle*.84);
    flame(-.51-shock*.12,-.22,.36,.41+shock*.19,-.29,.138,3*u,.92,lean?10:20);
    flame(.41+shock*.12,-.27,.43,.56+shock*.11,-.24,.152,3*u+2,.88,lean?9:18);
    if(!lean)flame(.55+shock*.12,-.32,.57,.45,-.18,.083,3*u+1,.75,13);
    origin(f.x,f.y-.42,f.z,.17,f.direction,sc,foxCinder,settle*.87);
    for(let j=0;j<(lean?3:8);j++){
      const a=.62+.26*j,q=(.39+.65*shock)*(.75+.25*sin(j*5.5));
      const side=j%2===0?1:-1;
      fleck(side*cos(a*.63)*q,sin(a)*q+.18,a*side,.17-.075*u,.021,.88,1,2);
    }
  }


  function superMove(p,plane,sub) {
    // Derive this from move time, not a power event: item pickups and boss
    // phases also send power. The halo collapses before the frame-29 release.
    const t=p.len-p.left+sub;
    if(p.id===3)return foxSuper(p,plane,t);
    if(t<0||t>53)return;
    const charge=t<29, u=charge?t/29:(t-29)/24;
    const fade=charge?smooth(u*5)*(1-smooth((u-.78)/.22)):1-smooth((u-.16)/.84);
    if(fade<=.002)return;
    const r=charge?1.26-.29*smooth(u):.83+.51*out(u);
    const dir=p.dir, id=p.id, palette=palettes[id], spin=charge?.78*u:-.12-.42*u;
    // Behind the character: a rotating broken seal with individual pet glyphs.
    origin(p.x,p.y+1.26,plane,-.81,dir,lean?.88:1,palette,.95*fade);
    // The *silhouette* is specific to the move, even on a monochrome display.
    // Keep rotations small for the high-contrast silhouettes (ice and thunder).
    if(id===5 || id===6) {
      if (id===5) iceBloom(p,plane,charge,u,fade);
      else tideBreaker(p,plane,charge,u,fade);
    } else if(id===1) {
      for(let j=0;j<5;j++) {
        const a=spin*.52+j*turn/5+PI/2;
        curl(.71*r*cos(a),.71*r*sin(a),.46*r,.46*r,a-1.64,3.27,.081,.97,lean?9:14);
      }
    } else if(id===2) {
      for(let j=0;j<2;j++) {
        const a=spin+j*PI+.18;
        curl(0,0,r,r,a,PI-.09,.122,.96,lean?11:20);
        curl(r*.64*cos(a),r*.64*sin(a),r*.36,r*.36,a,-2.14,.093,.99,lean?6:11);
      }
    } else if(id===4) {
      // The three claws travel in parallel across the rear plane. Their
      // offset and open negative space keep this distinct from the sun.
      for(let j=-1;j<=1;j++) {
        const d=.48*j+.17*spin;
        fleck(d,.015,.825,3.67*r,.143,.98);
        fleck(d+.103,-.04,.827,3.42*r,.044,.98,1,2);
        if(!lean)fleck(d-.152,.015,.87,3*r,.03,.84);
        glint(d+.98*r,1.01*r,.8,.126,.95);
      }
    } else if(id===7) {
      const sides=8, step=turn/sides, dist=r*cos(step*.5);
      for(let j=0;j<sides;j++) {
        const a=spin*.29+j*step;
        const x=dist*cos(a),y=dist*sin(a);
        lightning(x,y,a+PI/2,.877*r,.92);
        if(!lean)curl(0,0,r*1.13,r*1.13,a,.76*step,.038,.81,6,false);
      }
    } else {
      for(let j=0;j<4;j++) {
        const a=spin+j*PI/2;
        curl(0,0,r,r,a,PI/2-.17,.079,.91,lean?8:13);
        if(!lean)curl(0,0,r*1.09,r*1.09,a+.17,PI/2-.6,.033,.8,9,false);
      }
    }
    const count=id===4||id===5||id===6?0:lean?8:12;
    for(let i=0;i<count;i++) {
      const a=spin*(id===7?.29:1)+i*turn/count;
      const l=r*(1.09+(i%2)*.13)+(charge?.21*(1-u):.13*u);
      signature(id,cos(a)*l,sin(a)*l,a+(charge?PI:0),i%2?.82:1.09,1);
    }
    // A mirrored pair of low brush strokes around the feet. Air supers keep
    // the corona but do not draw a false ground contact.
    if(p.y<.08) {
      origin(p.x,.104,plane,.18,dir,lean?.83:1,palette,fade);
      const radius=charge?1.51-.55*u:1.01+1.43*out(u);
      for(let j=0;j<2;j++)curl(0,0,radius,.135*radius,spin+j*PI,2.96,.055,.83,lean?10:17);
      if(!charge)for(const d of [-1,1]) {
        fleck(d*radius*.92,.105,.08*d,1.26-.55*u,.055,1);
        fleck(d*radius*.76,.16,.16*d,.91-.51*u,.028,.71);
      }
    }
  }
  const dustOutline = [[-1,0],[-.65,.34],[-.25,.47],[.28,.32],[1,0]];
  function dustCap(x,y,r,s,alpha) {
    if(alpha<.015||n+12>CAP)return;
    for(let j=0;j<4;j++){
      const a=dustOutline[j],b=dustOutline[j+1];
      v(x+a[0]*r*s,y+a[1]*r,j===1?1:3,j===0?.04*alpha:.73*alpha);
      v(x+b[0]*r*s,y+b[1]*r,j===2?1:3,j===3?.03*alpha:.68*alpha);
      v(x-r*.12*s,y+r*.09,2,alpha*.76);
    }
  }
  // Ground-contact counterpart to combat flashes: compressed, neutral dust
  // and a dark contact edge, never a ring, screen flash, or stand-up plume.
  function soleContact(f,age,reduced) {
    if(age<0||age>=f.life||(reduced&&age>=.124))return;
    const t=sat(age/.17),spread=out(t),hold=1-smooth((t-.25)/.75);
    const travel=f.travel || 0, sc=lean?.82:1;
    const x=f.x+f.direction*.055*travel;
    origin(x,.083,f.z,.57,f.direction,sc,solePalette,reduced?.64*(1-smooth((age-.086)/.038)):hold);
    if(reduced){
      // The accessible cue changes opacity only. No fling or changing scale.
      fleck(-.34,-.032,.003,.52,.047,.93,3,1);
      fleck(.30,-.027,-.009,.44,.042,.90,3,1);
      return;
    }
    // Dark compression edge reads on the sunlit stage and the ivory interior
    // still reads on dark maps. Longer rear stroke communicates horizontal drift.
    const rear=.33+(.22+.20*travel)*spread,lead=.30+(.22-.11*travel)*spread;
    const low=1-.47*spread;
    fleck(-rear,-.023,-.025,(.64+.20*spread)*(1+.22*travel),.078*low,.94,3,1);
    fleck(lead,-.017,.033,.58+.17*spread,.066*low,.91,3,1);
    fleck(-rear-.046,.02,-.059,.45+.09*spread,.029*low,.97,0,2);
    fleck(lead+.031,.020,.058,.37+.10*spread,.025*low,.94,0,2);
    // Small cohesive dust caps below ankle height, not sharp magic rays.
    dustCap(-rear-.12*spread,.051,.24+spread*.14,-1,.90);
    dustCap(lead+.072*spread,.044,.19+spread*.079,1,.79);
    const count=lean?3:5;
    for(let j=0;j<count;j++){
      const back=j%2===0,s=back?-1:1;
      // Deterministic stagger: tiny puffs detach outboard, then fall.
      const q=out((t-(j%3)*.065)/.90),h=(j%3)*.020+.044;
      const radius=.28+.08*(j%3)+(.37+.35*(back?travel:1-travel))*q;
      const y=.026+h*sin(PI*q)+.075*sin(PI*q*.81)*(1-(j%3)*.2);
      const opacity=.84*(1-smooth((q-.18)/.82));
      fleck(s*radius,y,s*(.14+.096*(j%3)),.092+.081*(1-q),.036+.011*(j%3),opacity,0,j%3===0?2:1);
    }
  }


  const floorFinishPalette=[0xad6d49,0xeaba74,0xfff0b9,0x53364a].map(x=>new T.Color(x));
  function floorWin(f,age,reduced){
    if(age<0||age>=f.life)return;
    const u=age/f.life;
    const easeOut=out(u/.76),dim=1-smooth((u-.50)/.50);
    // The event consumes the existing KO flash slot. Accent lives below the
    // ankle and behind the leading shoe; it cannot overlap a face or HUD.
    origin(f.x,.078,f.z,.16,1,1,floorFinishPalette,dim);
    if(reduced||lean){
      // Fixed positions, same quiet opacity fallback at low quality.
      fleck(-.65,-.012,-.014,.60,.027,.64,3,2);
      fleck(.65,-.012,.014,.60,.027,.64,3,2);
      return;
    }
    const release=smooth((u-.10)/.39)*(1-smooth((u-.74)/.26));
    for(const sign of [-1,1]){
      // Let the actual contact flash speak first. The finish is a low,
      // short stage mark, not a second hit or a floating explosion.
      const foot=sign*(.58+.14*easeOut);
      fleck(foot,-.012,sign*.014,.58-.13*u,.032*(1-.44*u),.78,3,2);
      const side=sign*(.78+.48*easeOut),a=sign>0?.16:PI-.16;
      curl(side,.008,.36+.32*easeOut,.053+.042*release,
        a,sign*1.66,.051*(.92-.28*u),.72*release,12,false);
      fleck(side+sign*(.13+.25*easeOut),.036+.04*release,sign*.15,
        .23*(1-.48*u),.018,.64*release,0,2);
    }
  }


  // A pair of ground-level brushstrokes flares out with the final contact.
  // Cool enamel, gold flecks and an ivory edge read against sunlit boards.
  const seal=[0x142448,0x42ecf5,0xfff8d4,0xffb629].map(c=>new T.Color(c));
  function stamp(x,y,d,key,a){
    const c=seal[key], p=position.array, rgba=color.array, k=n*3, l=n*4;
    p[k]=x;p[k+1]=y;p[k+2]=d;
    rgba[l]=c.r;rgba[l+1]=c.g;rgba[l+2]=c.b;rgba[l+3]=a;
    n++;
  }
  function teamSeal(f){
    const u=(f.age-.034)/(f.sealEnd-.034);
    if(u<=0)return;
    const power=smooth(u/.28)*(1-smooth((u-.41)/.59));
    const t=out(u/.92),lift=sin(PI*u);
    const rx=.77+.62*t,rz=.48+.38*t;
    for(let sign=-1;sign<=1;sign+=2){
      let x0=0,z0=0,x1=0,z1=0,x2=0,z2=0,w=0,h=0;
      for(let i=0;i<=7;i++){
        const v=i/7,a=1.56-1.91*v-.16*t;
        const dx=sign*cos(a),dz=sin(a),q=sin(PI*v);
        const alpha=power*(1-(1-q)**2);
        const x=f.x+rx*dx,z=f.z+rz*dz;
        const ox=.24*q*dx,oz=.36*q*dz;
        const ax=x-ox,az=z-oz,cx=x+ox*.49,cz=z+oz*.49;
        const crest=.057+.15*v*lift;
        if(i){
          stamp(x0,.043,z0,0,w*.32);stamp(x1,h,z1,0,w);stamp(ax,.043,az,0,alpha*.32);
          stamp(x1,h,z1,0,w);stamp(cx,crest,cz,0,alpha);stamp(ax,.043,az,0,alpha*.32);
          stamp(x1,h,z1,2,w);stamp(x2,.043,z2,1,w);stamp(cx,crest,cz,2,alpha);
          stamp(x2,.043,z2,1,w);stamp(x+ox,.043,z+oz,1,alpha);stamp(cx,crest,cz,2,alpha);
        }
        x0=ax;z0=az;x1=cx;z1=cz;x2=x+ox;z2=z+oz;w=alpha;h=crest;
      }
      // Grounded endpoints: the split tip grows up, never below the mat.
      const a=.57-.23*t,len=.46+.058*lift;
      origin(f.x+sign*(rx-.24),.074+.041*lift,f.z,.04,sign,1,seal,power);
      fleck(.58*len*cos(a),.58*len*sin(a),a,len,.050,1,3,2);
      fleck(.27,.005,.13-.10*t,.47-.11*u,.031,.96,0,2);
      glint(.43,.09+.071*lift,.20+.26*t,.118,1);
    }
  }

  function shot(s,id,plane,sub,time) {
    const dir=Math.sign(s.v)||1;
    origin(s.x+s.v*sub,s.y,plane,-.14,dir,1,palettes[id],.97);
    for(const sign of [-1,1]) {
      const a=.13*sign;
      fleck(-.47,sign*.104+.025*sin(18*time+sign),a,.75,.048,.88);
      if(!lean) {
        const u=(time*3.6+(sign===1?.5:0))%1;
        signature(id,-.39-.7*u,sign*(.19-.088*u),a,.51*(1-u),.9*(1-u));
      }
    }
  }
  // Low receiving outline: a dark outside lip and lighter inner brush.
  // Actual actor, pose, depth and shadow stay in the native route.
  const receiveInk=[new T.Color(0x203b3c),new T.Color(0x85d7bf),new T.Color(0x2e6964)];
  let koGroundCount=0;
  function koGround(m,compact) {
    const steps=compact?4:6,h=.027,alpha=(compact?.78:.90)*m.strength;
    const rx=compact?.70:.77, rz=compact?.405:.457;
    const vtx=(p,c,opacity)=>{const c1=receiveInk[c];position.setXYZ(n,p[0],h,p[1]);color.setXYZW(n++,c1.r,c1.g,c1.b,opacity*alpha);};
    if(n+steps*12>CAP)return;
    for(const [start,sweep] of [[-.18,2.02],[2.93,1.75]]){
      const at=j=>{const u=j/steps,k=.22+.78*sin(PI*u),a=start+sweep*u,cs=cos(a),sn=sin(a);
        return [[m.x+cs*(rx-.075*k),m.z+sn*(rz-.061*k)],[m.x+cs*(rx+.061*k),m.z+sn*(rz+.052*k)]];};
      for(let i=0;i<steps;i++){
        const [a,b]=at(i),[c,d]=at(i+1);
        vtx(a,1,.61);vtx(b,0,.98);vtx(d,0,.92);vtx(a,1,.61);vtx(d,0,.92);vtx(c,2,.68);
      }
    }
  }
  // Optional lower-zone linework only; primary contact, body, filter and KO arc remain.
  const feelInk={hit:[0x763b22,0xffa341,0xffe3ac,0x533039],guard:[0x244a73,0x49b9f0,0xcceeff,0x2a3958],
    parry:[0x145859,0x52e5be,0xe6fff4,0x355d56],air:[0x7c615c,0xe4bda5,0xffece4,0x6c5c66]};
  for(const k in feelInk)feelInk[k]=feelInk[k].map(c=>new T.Color(c));
  let fightStat={vertices:0,slots:[]};
  function smallFeedback(f,tick,compact,reduced){
    const age=tick-f.tick,u=sat(age/f.life),fade=(1-u)**1.46;
    const air=f.kind==='air', guard=f.kind==='guard', parry=f.kind==='parry';
    const drift=air?.24*out(u):.04*out(u), o=(reduced?.48:compact?.67:.75)*fade;
    origin(f.x+f.dir*drift,f.y,f.z,.11,f.dir,1,feelInk[f.kind],o);
    if(air){
      fleck(-.10,0,.12,.44,.023,.85,0,2);
      if(!reduced)fleck(-.16,-.069,.10,.27,.014,.59,3,1);
    }else if(guard||parry){
      const gap=parry?.136:.106;
      fleck(-gap,0,.90,.20,.028,.88,0,2);
      fleck(gap,0,2.10,.20,.026,.88,0,2);
      if(parry&&!reduced)fleck(0,-.087,0,.22,.014,.69,3,1);
    }else{
      fleck(-.15,0,-.42,.24,.03,.90,0,2);
      fleck(.08,-.07,.38,.29,.038,.86,0,2);
    }
  }
  function update(game,pool,depth,sub,time,reduced,quality,width,receipt=[],feedback=[]) {
    n=0;
    const many=game?.p.length>2;
    slope=(many?4.65:3.87)/17;
    lean=many||quality<1||width<700;
    interfere=0;
    if(game&&!reduced) {
      findCrowd(game,sub);
      for(let i=0;i<game.p.length;i++) {
        const p=game.p[i];
        if(p.act==="super"&&p.hp>0){
          interfere=pressure[i]||0;
          superMove(p,depth(i),sub);
        }
      }
      for(const f of pool) {
        if(!(f.age<f.life))continue;
        interfere=0;
        if(f.cue) {
          collision(f,f.age/f.life); // primary hit, perfect guard, block, break and counter stay unchanged
          if(f.foxBurst) {
            interfere=pressure[f.sourceIndex]||0;
            foxImpact(f,f.age/f.life);
          }
        }
        else if(f.launch) {
          if(f.ultimate)interfere=pressure[f.sourceIndex]||0;
          launch(f,f.age/f.life);
        }
      }
      interfere=0;
      // Limit to the same six projectiles as the game renderer.
      for(let i=0;i<min(6,game.shots?.length||0);i++) {
        const s=game.shots[i];
        shot(s,game.p[s.i].id,depth(s.i),sub,time);
      }
    }
    // Lowest draw priority: if the shared combat buffer is tight, the
    // existing hit / shield / launch stroke was already written first.
    interfere=0;
    if(game)for(const f of pool) {
      if(f.cue||f.age>=f.life)continue;
      if(f.sole&&n+78<=CAP)soleContact(f,f.age,reduced);
      else if(f.floorWin&&n+264<=CAP)floorWin(f,f.age,reduced);
    }
    // Embellishment comes last. Never wake the mesh, take an extra draw,
    // crowd a contact out of the buffer or change the low-motion fallback.
    if(many && game.phase==="round" && !reduced && quality>=.8 && n && n+216<=CAP){
      for(const f of pool)if(f.age<f.sealEnd){
        teamSeal(f);
        break;
      }
    }
    const receiveStart=n;
    for(const mark of receipt)koGround(mark,reduced||lean);
    koGroundCount=n-receiveStart;
    const fbStart=n, fbLimit=min(CAP,n+72);
    fightStat={vertices:0,slots:[]};
    for(const f of feedback){
      if(n+18>fbLimit||game.tick-f.tick>=f.life)continue;
      const prior=n;smallFeedback(f,game.tick+(sub||0),lean,reduced);
      if(n!==prior)fightStat.slots.push(f.anchor);
    }
    fightStat.vertices=n-fbStart;
    g.setDrawRange(0,n);
    mesh.visible=n>0;
    if(n) {
      for(const attr of [position,color]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0,n*attr.itemSize);
        attr.needsUpdate=true;
      }
    }
  }
  update.crowd=findCrowd;
  update.koGroundCount=()=>koGroundCount;
  update.fightStats=()=>({vertices:fightStat.vertices,slots:fightStat.slots.slice()});
  return update;
}
