  // Original production-detail character meshes. All positions are xyz, not traced sprites.
  // CPU projection runs once per model; opaque surfaces are backface-culled and
  // painter-sorted. The resulting SVG scales sharply with the existing battle UI.
  const DICE_MODELS3D = (() => {
    const names = ['hero','guardian','gambler','alchemist','slime','rat','bat','archer','knight','toad','shroom','bandit','wolf','golem','wisp','spider','guard','snake','crystal','mimic','lord','witch'];
    const cache = new Map(), TAU = Math.PI * 2;
    const sub=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], norm=a=>{const d=Math.hypot(...a)||1;return a.map(x=>x/d);};
    function mesh(character=false) {
      const faces=[];
      const face=(v,c,glow=false)=>faces.push({v,c,glow});
      function box(x,y,z,w,h,d,c) {
        const v=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(a=>[x+a[0]*w/2,y+a[1]*h/2,z+a[2]*d/2]);
        [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]].forEach(q=>face(q.map(i=>v[i]),c));
      }
      // Round-box shells have genuine bevel faces and preserve overall part extents.
      function bevel(x,y,z,w,h,d,c,r=Math.min(w,h,d)*.16,warp=0) {
        const rings=[[-d/2,r],[-d/2+r,r*.29],[d/2-r,r*.29],[d/2,r]];
        const shape=[[-1,-1,0],[-1,-1,1],[1,-1,1],[1,-1,0],[1,1,0],[1,1,1],[-1,1,1],[-1,1,0]];
        const v=rings.map(([q,b])=>shape.map(([a,e,k],i)=>{
          const f=[x+a*(w/2-(k?b:0)),y+e*(h/2-(k?0:b)),z+q];
          return [f[0]+warp*Math.sin(i*2.4+q*.14),f[1]+warp*Math.cos(i*1.7+q*.10),f[2]];
        }));
        face(v[0].slice().reverse(),c); face(v[3],c);
        for(let j=0;j<3;j++)for(let i=0;i<8;i++){const k=(i+1)%8;face([v[j][i],v[j][k],v[j+1][k],v[j+1][i]],c);}
      }
      // Irregular stone submeshes with switched azimuth, taper and a rounded cut.
      function rock(x,y,z,w,h,d,c,wobble=0) {
        const bands=[[-.50,.57],[-.42,.83],[-.25,1],[.17,.94],[.40,.73],[.50,.48]];
        const n=12,v=bands.map(([q,r],j)=>Array.from({length:n},(_,i)=>{
          const a=TAU*i/n+.11*Math.sin(j), rough=1+.085*Math.cos(i*2.43+j*.47+wobble);
          return [x+w*.5*r*rough*Math.cos(a),y+h*(q+.028*Math.sin(i*2.3+j*.8)),z+d*.5*r*rough*Math.sin(a)];
        }));
        for(let j=0;j<v.length-1;j++)for(let i=0;i<n;i++){
          const k=(i+1)%n;face([v[j][i],v[j+1][i],v[j+1][k]],c);face([v[j][i],v[j+1][k],v[j][k]],c);
        }
        face(v[0],c);face(v[v.length-1].slice().reverse(),c);
      }
      function ell(x,y,z,rx,ry,rz,c,n=10,r=6) {
        if(character){n=Math.ceil(n*1.43/4)*4;r=Math.ceil(r*1.48/2)*2;}
        const v=[];for(let j=0;j<=r;j++){const t=Math.PI*j/r;v[j]=[];for(let i=0;i<n;i++){const a=TAU*i/n;v[j][i]=[x+rx*Math.sin(t)*Math.cos(a),y+ry*Math.cos(t),z+rz*Math.sin(t)*Math.sin(a)];}}
        for(let j=0;j<r;j++)for(let i=0;i<n;i++){const k=(i+1)%n;if(j===0)face([v[j][i],v[j+1][k],v[j+1][i]],c);else if(j===r-1)face([v[j][i],v[j][k],v[j+1][k]],c);else face([v[j][i],v[j+1][i],v[j+1][k],v[j][k]],c);}
      }
      function lathe(x,z,rings,c,n=10) {
        if(character)n=Math.ceil(n*1.62/4)*4;
        const v=rings.map(([y,r])=>Array.from({length:n},(_,i)=>[x+r*Math.cos(TAU*i/n),y,z+r*Math.sin(TAU*i/n)]));
        for(let j=0;j<v.length-1;j++)for(let i=0;i<n;i++){const k=(i+1)%n;face([v[j][i],v[j+1][i],v[j+1][k],v[j][k]],c);}
        face(v[0],c);face(v[v.length-1].slice().reverse(),c);
      }
      function prism(points,depth,c) {
        if(points.reduce((s,p,i)=>{const q=points[(i+1)%points.length];return s+p[0]*q[1]-q[0]*p[1];},0)<0)points=points.slice().reverse();
        const f=points.map(([x,y,z=0])=>[x,y,z+depth/2]),b=points.map(([x,y,z=0])=>[x,y,z-depth/2]);
        face(f,c);face(b.slice().reverse(),c);for(let i=0;i<f.length;i++){let j=(i+1)%f.length;face([f[i],b[i],b[j],f[j]],c);}
      }
      function rod(a,b,r,c,n=7) {
        if(character)n=Math.ceil(n*1.60/4)*4;
        const dir=norm(sub(b,a)),u=norm(cross(dir,Math.abs(dir[1])<.9?[0,1,0]:[1,0,0])),v=cross(dir,u);
        const rings=[a,b].map(p=>Array.from({length:n},(_,i)=>p.map((q,k)=>q+r*(u[k]*Math.cos(TAU*i/n)+v[k]*Math.sin(TAU*i/n)))));
        for(let i=0;i<n;i++){let j=(i+1)%n;face([rings[0][i],rings[0][j],rings[1][j],rings[1][i]],c);}face(rings[0].slice().reverse(),c);face(rings[1],c);
      }
      const eye=(x,y,z,c='#f4e1bb',r=2)=>{ell(x,y,z,r,r*1.15,r*.6,c,7,4);ell(x,y,z+r*.45,r*.48,r*.68,r*.35,'#121521',6,4);ell(x-r*.12,y+r*.25,z+r*.77,r*.16,r*.17,r*.13,'#fbebd3',4,3);};
      const spike=(x,y,z,h,c)=>lathe(x,z,[[y,3],[y+h,0]],c,6);
      return {faces,face,box,bevel,rock,ell,lathe,prism,rod,eye,spike};
    }
    function build(id) {
      const m=mesh(true),{bevel,rock,ell,lathe,prism,rod,eye,spike}=m;
      const box=bevel;
      const gold='#d9ad54',steel='#aebfc9',dark='#202332',skin='#e5b68e',bone='#ddd4b4';
      function humanoid(color,armor=false) {
        ell(-8,12,0,5.7,11,6.5,dark,8,5);ell(8,12,0,5.7,11,6.5,dark,8,5);
        box(-9,4,4,13,8,19,'#34313b');box(9,4,4,13,8,19,'#34313b');
        lathe(0,0,[[18,16],[23,18],[28,17],[34,14],[42,15],[48,16],[53,15],[57,12]],color,12);
        lathe(0,0,[[25,15.8],[26,16.7],[30,16.6],[31,15.2]],'#594233',12);box(0,28.5,15.5,7,6,3,gold);
        ell(0,69,1,13.5,15,11.8,armor?steel:skin,12,8);
        if(armor){
          box(0,71.5,11,22,7,3,dark);box(0,71,13,2,11,2,gold);
          lathe(0,1,[[76,13],[79,12.4],[83,10.8]],'#748894',12);
          ell(-15,49,2,8,6,7,steel,8,5);ell(15,49,2,8,6,7,steel,8,5);
        }else{
          for(const s of[-1,1]){
            ell(s*11.5,68,2,2.5,4.3,2.7,'#bf8b70',8,5);
            ell(s*5.7,68,10.7,4.5,3.6,2,'#c59077',9,5);
            rod([s*2.8,75,11.4],[s*8.6,74.2,10.5],.85,'#633c3b',5);
            eye(s*5,72,11.8,'#f6e0bb',1.8);
          }
          ell(0,69.8,12.1,2.2,3,2.4,'#dfaa81',9,6);
          rod([-2.8,64.2,12.2],[2.8,64,12.2],.65,'#8c5550',5);
          ell(0,62,10,5.5,3.1,2.8,skin,8,5);
        }
        for(const side of[-1,1]){
          const hand=side<0?[-24,34,8]:[24,38,11], elbow=[side*20,42,side<0?4:6];
          rod([side*14,49,1],elbow,5.5,color);rod(elbow,hand,4.4,color);
          ell(...hand,4.7,4.8,4.4,armor?steel:skin,9,6);
          for(let j=0;j<3;j++)ell(hand[0]+side*(j-1)*1.55,hand[1]-1.9,hand[2]+2.2,1.15,1.9,1.55,armor?'#97aab8':'#dba784',5,3);
          ell(hand[0]-side*2.9,hand[1]+1.8,hand[2]+2.1,1.5,2,1.5,armor?steel:skin,6,4);
        }
      }
      function sword(x=26) {rod([x,28,11],[x,52,11],2.4,'#604230');box(x,48,11,18,4,5,gold);const tip=[x,95,11], ridge=[x,85,14], heel=[x,51,14];
        m.face([[x-4,51,11],heel,ridge,[x-3,88,11]],'#c5d3d8');m.face([heel,[x+4,51,11],[x+3,88,11],ridge],'#7f9fae');
        m.face([[x-3,88,11],ridge,tip],'#c5d3d8');m.face([ridge,[x+3,88,11],tip],'#91aab7');
        prism([[x-3.9,51,10.6],[x+3.9,51,10.6],[x+2.9,88,10.6],[x,95,11],[x-2.9,88,10.6]],1,steel);}
      function shield(x=-23,c='#356c8b') {prism([[x-11,53,12],[x+11,53,12],[x+10,29,12],[x,20,12],[x-10,29,12]],7,c);box(x,39,17,3,26,2,gold);box(x,42,17,15,3,2,gold);}
      function skull(y=69,r=14) {ell(0,y,3,r,r,r*.82,bone,10,7);box(0,y-11,8,r*1.1,9,9,bone);ell(-r*.36,y+1,r*.84,r*.28,r*.32,2,dark,8,5);ell(r*.36,y+1,r*.84,r*.28,r*.32,2,dark,8,5);}
      if(['hero','guardian','gambler','alchemist','bandit','guard','knight','archer','lord','witch'].includes(id)) {
        const colors={hero:'#308b8a',guardian:'#688198',gambler:'#673b89',alchemist:'#3c7554',bandit:'#724936',guard:'#4c5368',knight:'#97724c',archer:'#757b62',lord:'#852e43',witch:'#603d83'};
        humanoid(colors[id],['guardian','knight','guard'].includes(id));
        if(id==='hero'){ell(0,80,-1,15,10,13,'#287778',10,5);lathe(0,0,[[54,15],[60,16]],'#ba4f43',10);prism([[-13,55,-8],[-30,49,-9],[-28,29,-10],[-9,42,-9]],3,'#9e3d35');shield(-23,'#607a7d');sword();}
        if(id==='guardian'||id==='guard'){shield(-23,id==='guardian'?'#355a8c':'#655368');rod([25,28,10],[27,77,10],3,'#6b4932');ell(27,80,10,9,10,9,steel,8,5);spike(27,89,10,9,steel);lathe(0,0,[[82,12],[86,10]],steel,10);if(id==='guardian')prism([[-1,86,0],[0,103,0],[-22,96,-3],[-15,84,-2]],5,'#a44842');}
        if(id==='knight'){shield(-23,'#8d5638');sword();spike(-8,84,0,13,bone);spike(8,84,0,13,bone);}
        if(id==='gambler'){
          lathe(0,0,[[81.5,20],[82,23],[83,24],[84,23.6],[84.8,22.5],[84.8,12.4],[94,11.7],[97,10.8],[98,8.7]],'#363043',18);
          lathe(0,0,[[84.7,12.4],[85.7,12.7],[88.1,12.5],[88.5,12.2]],'#b45151',16);
          box(0,87,12,5,3.7,2.5,gold);prism([[-15,54,10],[-2,47,16],[-4,54,17],[-11,58,13]],2,'#a88bbb');
          prism([[15,54,10],[2,47,16],[4,54,17],[11,58,13]],2,'#9d80b5');
          box(26,54,13,16,16,16,'#ded7c0',2.35);for(const [x,y]of[[22,50],[30,58],[26,54]])ell(x,y,21.05,1.35,1.35,.48,'#913c4f',6,4);
          for(const [y,z]of[[50,10],[58,16]])ell(34.05,y,z,.46,1.15,1.15,'#623b4d',6,4);
          rod([-23,28,10],[-28,18,12],2.3,steel);
        }
        if(id==='alchemist'){ell(0,80,-1,15,12,13,'#28563f',10,5);for(const x of[-6,6]){ell(x,72,13,5,5,2,gold,8,4);ell(x,72,15,3.5,3.5,1,'#547b75',8,4);}lathe(25,12,[[39,7],[48,8],[53,3],[61,3]],'#5ea7a0',9);lathe(25,12,[[39,6],[48,7]],'#a8c865',9);box(25,61,12,8,4,8,'#6c4f37');}
        if(id==='bandit'){ell(0,82,-1,15,10,13,'#423c3c',10,5);box(0,66,12,25,9,3,'#46363e');sword();}
        if(id==='archer'){skull();rod([-25,31,10],[-31,49,10],2.5,'#93613d');rod([-31,49,10],[-25,73,10],2.5,'#93613d');rod([-25,31,10],[-25,73,10],.6,'#d4c8a2');rod([22,33,3],[20,75,-3],2,bone);}
        if(id==='lord'){skull(72);prism([[-21,57,-10],[-31,13,-13],[30,13,-13],[22,57,-10]],5,'#61273a');lathe(0,1,[[83,15],[89,16]],gold,10);for(const x of[-11,0,11])spike(x,89,4,12,gold);sword(28);box(-22,41,14,14,20,5,gold);}
        if(id==='witch'){lathe(0,0,[[82,24],[85,24],[85,13],[112,2]],'#423050',10);rod([25,20,11],[26,86,11],2.8,'#71523d');ell(26,89,11,7,9,7,'#a36dc9',8,6);}
      }else if(id==='slime'||id==='toad') {
        ell(0,25,0,36,25,27,id==='slime'?'#7dc66b':'#659358',14,8);
        if(id==='slime'){ell(-10,36,20,6,9,3,'#dfecc0',8,5);ell(10,36,20,6,9,3,'#dfecc0',8,5);eye(-10,36,23,dark,3);eye(10,36,23,dark,3);box(0,19,26,13,2,2,'#355e43');}
        else {ell(-22,10,9,15,10,16,'#567d4d',8,5);ell(22,10,9,15,10,16,'#567d4d',8,5);ell(-16,47,9,10,10,10,'#6d9958',8,5);ell(16,47,9,10,10,10,'#6d9958',8,5);eye(-16,49,18,'#e6cf73',5);eye(16,49,18,'#e6cf73',5);box(0,24,27,30,2,2,'#34543b');}
      }else if(id==='rat'||id==='wolf') {
        const c=id==='rat'?'#8e8879':'#4c536c';ell(3,26,-3,30,20,19,c,12,7);ell(-21,31,10,20,16,15,c,10,6);lathe(-29,21,[[19,8],[31,10]],c,8);ell(-35,28,26,5,4,4,id==='rat'?'#b47b7f':dark,7,4);
        for(const x of[-16,15])for(const z of[-9,12])rod([x,23,z],[x-3,5,z+2],4,c);
        if(id==='rat'){ell(-23,48,4,8,9,3,'#bd9393',8,5);ell(-9,45,10,7,8,3,'#bd9393',8,5);for(const[x,z]of[[-3,-5],[8,2],[18,-3]])ell(x,44,z,7,3,6,'#608653',7,3);rod([24,19,-8],[43,25,-19],2.3,'#ac7e85');rod([43,25,-19],[45,40,-21],1.8,'#ac7e85');}
        else{spike(-28,40,5,22,c);spike(-10,42,5,20,c);prism([[-7,26,-13],[29,24,-18],[41,35,-21],[28,37,-18]],7,c);}
        eye(-26,35,23,'#e2bd65',3.3);
      }else if(id==='bat') {
        ell(0,40,0,13,19,11,'#64517d',10,6);for(const s of[-1,1]){prism([[s*7,49,0],[s*45,68,-2],[s*53,43,2],[s*35,37,3],[s*24,25,5],[s*10,32,7]],3,'#724d92');rod([s*9,49,2],[s*45,68,-1],1.5,'#b09ac6');spike(s*8,51,1,18,'#64517d');eye(s*5,43,11,'#f0bc69',3);}
      }else if(id==='shroom') {
        lathe(0,0,[[2,12],[43,10],[49,7]],bone,10);ell(0,53,0,36,23,29,'#ae5260',14,7);lathe(0,0,[[44,34],[48,35]],'#dcc1a0',14);for(const[x,y,z]of[[-14,65,15],[12,69,12],[24,58,20],[-26,52,15]])ell(x,y,z,5,2,5,bone,7,4);eye(-5,26,10,dark,2);eye(5,26,10,dark,2);
      }else if(id==='golem') {
        // Boulder silhouette built from offset stone masses and chipped vein shapes.
        rock(0,38,1,35,36,24,'#807f77',.3);
        rock(0,67,0,27,25,24,'#99958b',1.7);
        bevel(1,57,9,19,8,9,'#6d6c63',2.2,.8);
        for(const side of[-1,1]){
          rock(side*26,42,0,17,25,21,'#7d7e72',side);
          rock(side*28.6,20,7,19,18,23,'#818278',side+2);
          rock(side*11,10,1,17,22,23,'#696e65',side+3);
          bevel(side*28,24.3,16,10,10,6,'#8e9081',2.5,1);
          bevel(side*7,71,10.8,10,4,5,'#5c6159',1);
          ell(side*7,68.2,13.2,2.7,1.38,1.15,'#c8e5b6',10,5);
          bevel(side*11.7,42,11.1,7.5,14,3,'#73786d',1.2,1);
        }
        prism([[-6,45,13],[0,53,14.5],[7,45,13],[0,35,14.5]],3.8,'#a6d2ad');
        m.face([[-4.6,45,15],[0,50,16],[1,45,17.55],[0,38,16]],'#d0e6b6',true);
        const seams=[[[0,44,17.1],[-4,38,14],[-11,35,12.8]],[[-4,38,14],[-2,33,13]],[[1,48,16],[7,51,13],[13,50,12.7]],[[-10,73,12],[-5,77,10],[1,78,8]]];
        for(const line of seams)for(let i=1;i<line.length;i++)rod(line[i-1],line[i],.62,'#454f4b',5);
      }else if(id==='wisp') {
        lathe(0,0,[[12,0],[31,17],[54,20],[76,12],[97,0]],'#7dbbce',10);ell(0,55,4,12,15,12,'#b9dbdf',10,6);eye(-6,58,16,'#e8f1dc',3);eye(6,58,16,'#e8f1dc',3);for(const s of[-1,1])rod([s*14,46,0],[s*27,61,0],3,'#76aec2');
      }else if(id==='spider') {
        ell(0,23,-5,23,18,21,'#684e7a',12,6);ell(0,21,18,18,14,14,'#47384f',10,6);for(const s of[-1,1])for(let i=0;i<4;i++){const a=[s*12,23,12-i*9],b=[s*(31+i*3),34-i*3,17-i*12],c=[s*(42+i*3),3,25-i*15];rod(a,b,2.2,'#6e5580');rod(b,c,1.7,'#48394e');}for(const x of[-8,0,8])eye(x,25,30,'#d9a96e',2.6);
      }else if(id==='snake') {
        const pts=[[-24,9,8],[-6,9,16],[20,10,12],[26,15,-4],[11,24,-8],[-3,39,-4],[-4,55,5]];for(let i=0;i<pts.length-1;i++)rod(pts[i],pts[i+1],7-i*.5,'#4d9e84',9);for(const side of[-1,1]){const x=side*12;rod([-4,48,5],[x,60,7],5,'#4d9e84',8);ell(x,68,9,10,10,11,'#61ac85',10,6);for(const s of[-1,1]){eye(x+s*4,70,19,'#e0ca77',2.2);prism([[x+s*3,64,18],[x+s*5,57,19],[x+s*6,64,18]],1.5,bone);}}
      }else if(id==='crystal') {
        for(const[x,z,h,r]of[[-17,-2,52,11],[13,-8,65,12],[0,10,86,16]])lathe(x,z,[[1,r],[h*.7,r],[h,0]],x?'#488caa':'#83c4cd',6);ell(-5,38,25,2,3,1,'#142d43',6,4);ell(5,38,25,2,3,1,'#142d43',6,4);
      }else if(id==='mimic') {
        box(0,18,0,64,30,38,'#805538');box(0,45,-4,64,17,37,'#9a7049');box(0,34,16,57,9,9,'#331c32');for(const x of[-25,25]){box(x,18,1,5,34,41,gold);box(x,47,-3,5,19,40,gold);}for(const x of[-19,-6,6,19])prism([[x-3,38,22],[x+3,38,22],[x,29,23]],2,bone);eye(-13,47,16,'#d3a566',4);eye(13,47,16,'#d3a566',4);box(0,22,23,10,11,4,gold);
      }
      return m;
    }
    const light=norm([-0.55,0.82,0.72]);
    const channels=new Map();
    function color(hex,n,glow) {
      let v=channels.get(hex);
      if(!v){v=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));channels.set(hex,v);}
      const key=Math.max(0,n[0]*light[0]+n[1]*light[1]+n[2]*light[2]),rim=Math.max(0,-n[0])*.07,fill=Math.max(0,n[2])*.16;
      const l=glow?1:.44+key*.51+fill+rim;
      const packed=(Math.min(255,Math.round(v[0]*l+5))<<16)|(Math.min(255,Math.round(v[1]*l+6))<<8)|Math.min(255,Math.round(v[2]*l+10));
      return '#'+packed.toString(16).padStart(6,'0');
    }
    function render(id, yaw) {
      if(!names.includes(id))id='slime';const key=id+':'+(yaw===undefined?'default':yaw);if(cache.has(key))return cache.get(key);
      const m=build(id),hero=['hero','guardian','gambler','alchemist'].includes(id),a=yaw===undefined?(hero?.60:-.64):yaw,ca=Math.cos(a),sa=Math.sin(a),tilt=.16,ct=Math.cos(tilt),st=Math.sin(tilt);
      const rotate=p=>{const x=p[0]*ca+p[2]*sa,z=-p[0]*sa+p[2]*ca;return[x,p[1]*ct-z*st,p[1]*st+z*ct];};
      const faces=[];
      for(const f of m.faces){
        const v=f.v.map(rotate);
        let nx=0,ny=0,nz=0,d=0;
        for(let i=0,j=v.length-1;i<v.length;j=i++){
          const [x,y,z]=v[j],[u,w,k]=v[i];
          nx+=(y-w)*(z+k);ny+=(z-k)*(x+u);nz+=(x-u)*(y+w);d+=z;
        }
        if(nz<=0)continue;
        const len=Math.hypot(nx,ny,nz);
        if(nz<=len*.005)continue;
        faces.push({v,n:[nx/len,ny/len,nz/len],z:d/v.length,c:f.c,g:f.glow});
      }
      faces.sort((a,b)=>a.z-b.z);
      const points=([x,y,z])=>{const q=.91/(1-z/420);return Math.round((60+x*q)*100)/100+','+Math.round((109-y*q)*100)/100;};
      const body=faces.map(f=>{const c=color(f.c,f.n,f.g);return '<polygon points="'+f.v.map(points).join(' ')+'" fill="'+c+'" stroke="'+c+'"/>';}).join('');
      const result='<svg class="model3d" data-model3d="'+id+'" data-model-forward="'+Math.sign(Math.sin(a))+'" data-model-faces="'+m.faces.length+'" data-rendered-faces="'+faces.length+'" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><ellipse cx="60" cy="109" rx="28" ry="5" fill="#030611" opacity=".34"/><g class="model-mesh" stroke-width=".16" stroke-linejoin="round">'+body+'</g></svg>';
      cache.set(key,result);return result;
    }
    // Scenery is also modeled in xyz; this camera is aligned to the room wall
    // rather than the actor camera. Cache by stone palette, never by room/save.
    const propCache = new Map();
    const stone = ['#465448','#495562','#635044','#504558'];
    function propMesh(kind,chapter) {
      const m=mesh(),{box,lathe,prism,spike,rod}=m;
      const c=stone[chapter-1]||stone[0];
      if(kind==='sconce') {
        box(0,4,-5,11,30,4,'#514035');
        box(0,3,0,6,5,16,'#71533a');
        lathe(0,6,[[1,3],[13,5],[19,10]],'#7f593a',8);
        lathe(0,6,[[19,10],[22,10]],'#b88a4c',8);
        lathe(0,6,[[22,8],[23,7]],'#352426',8);
        box(0,0,-2,3,25,5,'#574135');
      } else if(kind==='portal') {
        for(const side of[-1,1]){
          box(side*61,5,0,24,10,25,c);
          for(let i=0;i<4;i++)box(side*60,21+20*i,0,18+(i===3?4:0),18,19,c);
          box(side*61,89,0,26,7,24,c);
        }
        for(let i=0;i<11;i++){
          const a=Math.PI*i/11+.012,b=Math.PI*(i+1)/11-.012;
          // Crown blocks are real wedge prisms, with visible bevels into the gate.
          const coords=(r,t)=>[r*Math.cos(t),92+r*Math.sin(t),0];
          prism([coords(53,a),coords(69,a),coords(69,b),coords(53,b)],i===5?23:17,i===5?'#776d54':c);
        }
      } else if(kind==='plinth') {
        box(0,3,0,38,6,29,'#333948');
        box(0,10,0,28,11,21,c);
        box(0,17,0,34,5,25,c);
        const accent=['#90a47f','#83a6b3','#b17e5f','#a280a9'][chapter-1]||'#90a47f';
        // A broken point on a cut gemstone body differentiates the room accents.
        lathe(0,0,[[19,6],[25,7],[38,6],[43,0]],accent,6);
        box(0,11,11,9,3,1,'#937c57');
      } else throw new RangeError('Unknown room prop');
      return m;
    }
    function roomProp(kind,chapter=1,side=1) {
      const key=[kind,chapter,side].join(':');if(propCache.has(key))return propCache.get(key);
      const m=propMesh(kind,chapter),faces=[];
      const oblique=(p)=>[p[0]+side*p[2]*.22,p[1]-p[2]*.27,p[2]];
      for(const f of m.faces){
        const v=f.v.map(oblique),n=norm(v.reduce((s,p,i)=>{const q=v[(i+1)%v.length];return[s[0]+(p[1]-q[1])*(p[2]+q[2]),s[1]+(p[2]-q[2])*(p[0]+q[0]),s[2]+(p[0]-q[0])*(p[1]+q[1])];},[0,0,0]));
        if(n[2]<=.001)continue;
        faces.push({v,n,z:v.reduce((s,p)=>s+p[2]/v.length,0),c:f.c});
      }
      faces.sort((a,b)=>a.z-b.z);
      const polygons=faces.map(f=>{const fill=color(f.c,f.n,false);return '<polygon points="'+f.v.map(([x,y])=>x.toFixed(1)+','+(-y).toFixed(1)).join(' ')+'" fill="'+fill+'" stroke="'+fill+'" stroke-width=".3"/>';}).join('');
      const html='<g data-room-model="'+kind+'" data-model-faces="'+m.faces.length+'" aria-hidden="true">'+polygons+'</g>';
      propCache.set(key,html);return html;
    }
    return Object.freeze({names:Object.freeze(names),render,build,propMesh,roomProp});
  })();
