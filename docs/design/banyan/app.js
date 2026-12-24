// ---------- shapes ----------
const LEAF='M50 0C57 11 96 20 96 58C96 85 74 100 50 100C26 100 4 85 4 58C4 20 43 11 50 0Z'; // banyan leaf, tip up, stem at the bottom
const rng=s=>()=>((s=Math.imul(s^s>>>15,2246822507)+0x9e3779b9|0,(s>>>0)/4294967296));
const f=n=>+n.toFixed(1);
/** one small leaf as a path, base at x,y, pointing along angle a (degrees, 0 = up) */
function sprig(x,y,len,a,w=.36){const r=a*Math.PI/180,p=(u,v)=>`${f(x+u*Math.cos(r)+v*Math.sin(r))} ${f(y+u*Math.sin(r)-v*Math.cos(r))}`;const k=len*w;
 return `M${p(0,0)}C${p(-k*1.25,len*.18)} ${p(-k,len*.72)} ${p(0,len)}C${p(k,len*.72)} ${p(k*1.25,len*.18)} ${p(0,0)}Z`}
/** clumps [x,y,r] become one path: a solid heart plus leaves fringing the rim */
function foliage(clumps,seed,size=13){const R=rng(seed);let d='';for(const [x,y,r] of clumps){const q=r*.84;d+=`M${f(x-q)} ${y}a${f(q)} ${f(q)} 0 1 1 ${f(q*2)} 0a${f(q)} ${f(q)} 0 1 1 ${f(-q*2)} 0Z`;
 const n=Math.round(r*.62);for(let i=0;i<n;i++){const a=(i/n)*360+R()*22,rad=a*Math.PI/180,k=r*(.66+R()*.2),lean=(90-Math.abs(((a+360)%360)-180))*0;d+=sprig(x+Math.sin(rad)*k,y-Math.cos(rad)*k,size*(.75+R()*1.05),a+(R()-.5)*95+lean,.38+R()*.1)}}return d}
/** loose leaves inside the clumps, one tone lighter, so the mass has depth */
function dapple(clumps,seed,size=12,den=.2){const R=rng(seed);let d='';for(const [x,y,r] of clumps)for(let i=0,n=Math.round(r*den);i<n;i++){const a=R()*6.283,k=Math.sqrt(R())*r*.86;d+=sprig(x+Math.cos(a)*k,y+Math.sin(a)*k,size*(.8+R()*.7),R()*300-150,.42)}return d}
/** a limb that tapers along a cubic curve */
function limb(p0,p1,p2,p3,w0,w1){const L=[],Rr=[],N=22;for(let i=0;i<=N;i++){const t=i/N,u=1-t,b=k=>u*u*u*p0[k]+3*u*u*t*p1[k]+3*u*t*t*p2[k]+t*t*t*p3[k],g=k=>3*u*u*(p1[k]-p0[k])+6*u*t*(p2[k]-p1[k])+3*t*t*(p3[k]-p2[k]);
 const dx=g(0),dy=g(1),m=Math.hypot(dx,dy)||1,w=(w0+(w1-w0)*t)/2;L.push([b(0)-dy/m*w,b(1)+dx/m*w]);Rr.push([b(0)+dy/m*w,b(1)-dx/m*w])}
 const s=a=>a.map(q=>f(q[0])+' '+f(q[1])).join('L');return `M${s(L)}A${f(w1/2)} ${f(w1/2)} 0 0 0 ${f(Rr[N][0])} ${f(Rr[N][1])}L${s(Rr.reverse())}A${f(w0/2)} ${f(w0/2)} 0 0 0 ${f(L[0][0])} ${f(L[0][1])}Z`}

// ---------- faces (ported from FaceAvatar.tsx, on a leaf instead of a disc) ----------
const INK='#2B1B14',CAP='M 29.5 44 C 27 24, 39 17, 50 17 C 61 17, 73 24, 70.5 44 C 68.5 37.5, 66 33.5, 62 31.5 C 56 29.5, 44 29.5, 38 31.5 C 34 33.5, 31.5 37.5, 29.5 44 Z',
PART='M 29.5 46 C 26.5 23, 39 16.5, 50 16.5 C 61 16.5, 73.5 23, 70.5 46 C 67 38, 61 32.5, 50 27 C 39 32.5, 33 38, 29.5 46 Z',
MOU='M 40.5 53.8 C 43 50.8, 47.8 51.4, 50 53.2 C 52.2 51.4, 57 50.8, 59.5 53.8 C 56.5 55.6, 52.6 55.2, 50 54.4 C 47.4 55.2, 43.5 55.6, 40.5 53.8 Z',
BEARD='M 30.8 48 C 30.2 62, 38.5 71, 50 71.5 C 61.5 71, 69.8 62, 69.2 48 C 67.2 55.5, 62.5 59.8, 57.5 60.2 C 54.5 58.4, 45.5 58.4, 42.5 60.2 C 37.5 59.8, 32.8 55.5, 30.8 48 Z';
const AGE={child:'#D6F09A',adult:'#9FD98C',elder:'#5FB583'}; // a leaf deepens as it ages
const P={
 Isha:{rel:'You',age:'adult',skin:'#DDA77A',hair:'#231713',style:'long',acc:[],clothes:'#F2A65A',trim:'#fff',tone:'child'},
 Kabir:{rel:'Brother',age:'child',skin:'#C88F62',hair:'#1C120D',style:'curly',acc:[],clothes:'#3F7FB8',trim:'#F7D98A'},
 Tara:{rel:'Sister',age:'child',skin:'#E0AE86',hair:'#231713',style:'plaits',acc:[],clothes:'#E8718D',trim:'#F4C542'},
 Rajesh:{rel:'Papa',age:'adult',skin:'#C48B5C',hair:'#1F1511',style:'short',acc:['moustache'],clothes:'#2E6F9E',trim:'#E9EFD9'},
 Meena:{rel:'Mummy',age:'adult',skin:'#E0AE86',hair:'#1E1410',style:'bun',acc:['bindi','saree'],clothes:'#C4456B',trim:'#F4C542'},
 Suresh:{rel:'Chacha',age:'adult',skin:'#C08656',hair:'#1E1612',style:'short',acc:['beard','moustache','glasses'],clothes:'#E08A3C',trim:'#fff'},
 Vinod:{rel:'Dada',age:'elder',skin:'#BE8558',hair:'#EDEDE8',style:'bald',acc:['glasses','moustache'],clothes:'#F3E3C3',trim:'#D9A28F'},
 Kamla:{rel:'Dadi',age:'elder',skin:'#D6A57B',hair:'#D5D5D0',style:'bun',acc:['glasses','bindi','saree'],clothes:'#8A5BA3',trim:'#F4C542'},
 Shanta:{rel:'Nani',age:'elder',skin:'#CF9A6E',hair:'#C4C4C0',style:'plait',acc:['bindi','dupatta'],clothes:'#3E78B5',trim:'#F0C560'},
 Raghu:{rel:'Pardada',age:'elder',skin:'#A56C43',hair:'#F2F2EE',style:'turban',acc:['beard','moustache'],clothes:'#F6EBD3',trim:'#E8853A'},
 Savitri:{rel:'Pardadi',age:'elder',skin:'#B9835A',hair:'#F2F2EE',style:'bun',acc:['bindi','dupatta'],clothes:'#2F8F83',trim:'#F6EBD3'}};
let uid=0;
function braid(h,r,x,y,l,len){let o='';const n=Math.round(len/6);for(let i=0;i<n;i++){const cx=x+i*l,cy=y+i*6;o+=`<ellipse cx="${cx}" cy="${cy}" rx="${4.2-i*.12}" ry="4.4" fill="${h}" stroke="${INK}" stroke-opacity=".25" stroke-width=".8"/><path d="M${cx-2.4} ${cy-1.4}L${cx} ${cy+1.8}L${cx+2.4} ${cy-1.4}" fill="none" stroke="${INK}" stroke-opacity=".3" stroke-width=".9"/>`}return o+`<ellipse cx="${x+n*l}" cy="${y+n*6+1}" rx="3.6" ry="2.8" fill="${r}"/>`}
/** a person on their leaf. ring: '' | 'has' | 'watch' */
function face(name,w,ring=''){const s=P[name],id='c'+(++uid),has=a=>s.acc.includes(a),ch=s.age==='child',top=ch?79.5:75,h=s.hair;let back='',over='',front='';
 if(s.style==='curly')for(let i=0;i<8;i++){const a=(200+i*20)*Math.PI/180;back+=`<circle cx="${f(50+21.5*Math.cos(a))}" cy="${f(37+20*Math.sin(a))}" r="7.2" fill="${h}"/>`}
 if(s.style==='long')back=`<path fill="${h}" d="M 27 46 C 24 22, 38 15.5, 50 15.5 C 62 15.5, 76 22, 73 46 L 77 80 C 77 88, 23 88, 23 80 Z"/>`;
 if(s.style==='bun')back=`<circle cx="50" cy="17.500" r="9" fill="${h}"/>`;
 if(s.style==='bald')back=`<g fill="${h}"><path d="M 33.5 31 C 26.5 34, 25 45, 28 54 L 33 50 C 34.5 43, 34.5 36, 33.5 31 Z"/><path d="M 66.5 31 C 73.5 34, 75 45, 72 54 L 67 50 C 65.5 43, 65.5 36, 66.5 31 Z"/></g>`;
 if(s.style==='plait')over=braid(h,'#C42B2B',31,52,-1.2,30);
 if(s.style==='plaits')over=braid(h,s.trim,30,50,-.7,24)+braid(h,s.trim,70,50,.7,24);
 if(s.style==='long')over=`<path fill="${h}" d="M 30 40 C 26 52, 26.5 66, 24 80 Q 31 85 38 79 C 35.5 68, 34.5 56, 33.5 44 Z"/><path fill="${h}" d="M 70 40 C 74 52, 73.5 66, 76 80 Q 69 85 62 79 C 64.5 68, 65.5 56, 66.5 44 Z"/>`;
 if(/short|curly/.test(s.style))front=`<path fill="${h}" d="${CAP}"/>`;
 if(/bun|plait|long/.test(s.style))front=`<path fill="${h}" d="${PART}"/>`;
 if(s.style==='bald')front=`<ellipse cx="44" cy="27.500" rx="6.5" ry="2.8" fill="#fff" opacity=".22" transform="rotate(-18 44 27.5)"/>`;
 if(s.style==='turban')front=`<path fill="${s.trim}" d="M 28.5 42 C 26 22, 38 11.5, 50 11.5 C 62 11.5, 74 22, 71.5 42 C 69 36, 66 32.5, 62 30.5 C 56 28.5, 44 28.5, 38 30.5 C 34 32.5, 31 36, 28.5 42 Z"/><path d="M 30.5 33 C 40 20, 60 20, 69.5 33M 29.5 26.5 C 40 14.5, 60 14.5, 70.5 26.5" fill="none" stroke="${INK}" stroke-opacity=".22" stroke-width="1.4"/>`;
 let body=`<path fill="${s.clothes}" d="${ch?'M 12 100 C 14 88, 30 79.5, 50 79.5 C 70 79.5, 86 88, 88 100 Z':'M 6 100 C 8 84, 26 75, 50 75 C 74 75, 92 84, 94 100 Z'}"/><path fill="${s.skin}" d="M 43.5 58 L 56.5 58 L 57.5 ${top+1} C 55 ${top+6}, 45 ${top+6}, 42.5 ${top+1} Z"/>`;
 if(has('dupatta'))body+=`<path fill="${s.trim}" d="M 6 100 C 8 ${top+8}, 26 ${top}, 50 ${top} C 74 ${top}, 92 ${top+8}, 94 100 L 82 100 C 80 ${top+16}, 68 ${top+9.5}, 50 ${top+9.5} C 32 ${top+9.5}, 20 ${top+16}, 18 100 Z"/>`;
 if(has('saree'))body+=`<path fill="${INK}" fill-opacity=".14" d="M 38 ${top} C 56 ${top+2}, 74 ${top+10}, 90 100 L 58 100 C 54 ${top+14}, 46 ${top+6}, 38 ${top} Z"/><path d="M 38 ${top} C 46 ${top+6}, 54 ${top+14}, 58 100" fill="none" stroke="${s.trim}" stroke-width="3"/>`;
 const bd=has('beard'),gl=has('glasses');
 const feat=`<g ${gl?'transform="translate(0 -1.8)"':''}><path d="M 38.5 40.2 Q 42.8 37.8 47 40M 53 40 Q 57.2 37.8 61.5 40.2" fill="none" stroke="${h}" stroke-linecap="round" stroke-width="1.900"/></g><circle cx="42.8" cy="45.5" r="2.4" fill="${INK}"/><circle cx="57.2" cy="45.5" r="2.4" fill="${INK}"/><circle cx="43.6" cy="44.7" r=".8" fill="#fff"/><circle cx="58" cy="44.7" r=".8" fill="#fff"/><path d="M 49.2 48.5 Q 51.8 51.8 48.6 52" fill="none" stroke="${INK}" stroke-linecap="round" stroke-opacity=".3" stroke-width="1.3"/>`
 +(s.age==='elder'?`<path d="M 37.5 51 Q 36 55.5 38.5 59 M 62.5 51 Q 64 55.5 61.5 59" fill="none" stroke="${INK}" stroke-linecap="round" stroke-opacity=".2" stroke-width="1.2"/>`:'')
 +(bd?`<path fill="${h}" d="${BEARD}"/>`:'')+(has('moustache')?`<path fill="${h}" d="${MOU}"/>`:'')
 +`<path d="${bd?'M 46 60.8 Q 50 63.6 54 60.8':'M 44 56.4 Q 50 61.8 56 56.4'}" fill="none" stroke="${bd&&h[1]<'4'?'#fff':INK}" stroke-linecap="round" stroke-width="${bd?1.5:2}"/>`
 +(has('bindi')?`<circle cx="50" cy="33.5" r="2" fill="#C42B2B"/>`:'')
 +(gl?`<g fill="#fff" fill-opacity=".2" stroke="#3B2A22" stroke-width="1.6"><circle cx="42.8" cy="45.5" r="6.4"/><circle cx="57.2" cy="45.5" r="6.4"/><path d="M 49.2 45 Q 50 43.6 50.8 45M 36.4 45 L 31.5 44.2 M 63.6 45 L 68.5 44.2" fill="none"/></g>`:'');
 const ht=ch?'transform="translate(50 47.5) scale(1.08) translate(-50 -44)"':'',bg=AGE[s.tone||s.age];
 return `<svg width="${w}" height="${f(w*1.06)}" viewBox="0 -3 100 106" role="img" aria-label="${name}"><defs><clipPath id="${id}"><path d="${LEAF}"/></clipPath></defs>
 ${ring?`<path d="${LEAF}" fill="none" stroke="var(--jam)" stroke-width="13" ${ring==='watch'?'stroke-dasharray="17 11"':''}/>`:''}
 <path d="${LEAF}" fill="${bg}"/><g clip-path="url(#${id})"><path d="M50 0V100M50 34C36 30 22 34 8 44M50 34C64 30 78 34 92 44M50 62C34 58 18 62 4 72M50 62C66 58 82 62 96 72" fill="none" stroke="#0C3828" stroke-opacity=".16" stroke-width="2"/>
 <g transform="translate(50 60) scale(1.06) translate(-50 -58)"><g ${ht}>${back}</g>${body}<g ${ht}>${over}<ellipse cx="50" cy="67" rx="7" ry="4" fill="${INK}" fill-opacity=".14"/><circle cx="30.2" cy="46" r="3.8" fill="${s.skin}"/><circle cx="69.8" cy="46" r="3.8" fill="${s.skin}"/><ellipse cx="50" cy="44" rx="19.5" ry="22" fill="${s.skin}"/><circle cx="37" cy="52.500" r="3.6" fill="#E2776C" fill-opacity=".32"/><circle cx="63" cy="52.500" r="3.6" fill="#E2776C" fill-opacity=".32"/>${front}${feat}</g></g></g></svg>`}

// ---------- icons: a 2.4 stroke and one solid leaf or fruit in each ----------
const lf=(x,y,l,a=0,w=.4)=>`<path d="${sprig(x,y,l,a,w)}" fill="currentColor" stroke="none"/>`;
const gear=(()=>{let d='';const n=8;for(let i=0;i<n;i++){const a=i*360/n;const pt=(r,o)=>{const q=(a+o)*Math.PI/180;return f(16+r*Math.sin(q))+' '+f(16-r*Math.cos(q))};d+=(i?'L':'M')+pt(9.3,-13)+'L'+pt(12.6,-8.500)+'L'+pt(12.6,8.5)+'L'+pt(9.3,13)}return d+'Z'})();
const I={
home:['Home',`<path d="M4 16.500 16 6l12 10.500M7.500 14v12h17V14"/><circle cx="16" cy="19.500" r="3.4" fill="currentColor" stroke="none"/>`],
family:['Family',`<path d="M16 28.500V14M16 24c-5.500 0-8.500-2.500-8.500-7M16 24c5.500 0 8.500-2.500 8.500-7"/>${lf(16,15.5,12.5,0,.42)}${lf(7.5,18,10.5,-14,.42)}${lf(24.5,18,10.5,14,.42)}`],
chat:['Care chat',`<path d="M16 5C22.600 5 28 9.300 28 15S22.600 25 16 25c-1.500 0-2.900-.2-4.200-.6L5.500 27.500l1.700-5.400C5.200 20.300 4 17.800 4 15 4 9.300 9.400 5 16 5Z"/>${lf(16,20.5,8.5,-38,.42)}${lf(16,20.5,8.5,38,.42)}`],
history:['History',`<path d="M8.600 8.200A11 11 0 1 0 16 5.500"/><path d="M16 11v5.500l4 2.500"/>${lf(17.5,5.500,10,-88,.42)}`],
settings:['Settings',`<path d="${gear}"/>${lf(16,20.4,8.8,0,.46)}`],
ai:['Smart chat',`<path d="M13 5c1 6 3.500 8.500 9.500 9.500-6 1-8.500 3.500-9.500 9.500-1-6-3.500-8.500-9.500-9.500C9.500 13.500 12 11 13 5Z"/>${lf(24,28,9.5,0,.44)}<path d="M24 27v2"/>`],
add:['Add a person',`<circle cx="13" cy="11.500" r="5"/><path d="M4 26.500c.5-5.500 4-8.500 9-8.500 2.300 0 4.200.6 5.700 1.700M24 28v-7"/>${lf(24,22,7.5,-42,.42)}${lf(24,22,7.5,42,.42)}`],
mic:['Speak',`<rect x="11.500" y="4" width="9" height="15" rx="4.500" fill="currentColor" stroke="none"/><path d="M6.500 15.500a9.500 9.500 0 0 0 19 0M16 25v3.500"/>`],
speaker:['Read aloud',`<path d="M5 12.500v7h4.500l6.500 5.500V7l-6.500 5.500Z" fill="currentColor"/><path d="M20.500 12a5.500 5.500 0 0 1 0 8M24 8.500a10.500 10.500 0 0 1 0 15"/>`],
rx:['Prescription',`<path d="M7 4.500h12l6 6v17H7Z"/><path d="M11.500 22.500h9M11.500 17.500h4"/>${lf(18.500,12.500,7.500,-68,.44)}`],
report:['For the doctor',`<path d="M7 4.500h12l6 6v17H7Z"/><path d="M16 12v9M12 17.500l4 4 4-4"/>`],
pill:['Medicine',`<path d="M9 11h14v14a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3Z"/><path d="M8 4.500h16V11H8Z" fill="currentColor"/>${lf(16,24.500,8.5,0,.44)}`],
drop:['Blood group',`<path d="M16 4c5 6 8.500 10 8.500 15a8.500 8.500 0 0 1-17 0C7.500 14 11 10 16 4Z"/><path d="M16 14.500c2.400 2.800 3.900 4.500 3.900 6.200a3.900 3.900 0 0 1-7.800 0c0-1.700 1.500-3.400 3.900-6.200Z" fill="currentColor" stroke="none"/>`],
allergy:['Allergy',`${[0,72,144,216,288].map(a=>`<path d="${sprig(16+Math.sin(a*Math.PI/180)*4.4,16-Math.cos(a*Math.PI/180)*4.4,8.6,a,.42)}"/>`).join('')}<circle cx="16" cy="16" r="2.700" fill="currentColor" stroke="none"/>`],
cam:['Photo',`<path d="M4 10h6l2-3.500h8l2 3.500h6v16H4Z"/><circle cx="16" cy="17.500" r="5.500"/>${lf(16,20.6,6.4,0,.46)}`],
gene:['Runs in family',`<path d="M16.500 5c-.5 5-4.500 7-5.500 11.500M16.500 5c.5 5 4.500 8 5.500 13"/><circle cx="10.500" cy="21.500" r="5.800" fill="currentColor" stroke="none"/><circle cx="22.500" cy="22.500" r="4.800"/>${lf(17,5.500,10.500,82,.42)}`],
eye:['Keep watch',`<path d="M3.500 16C7 10 11 7.500 16 7.500S25 10 28.500 16C25 22 21 24.500 16 24.500S7 22 3.500 16Z"/><circle cx="16" cy="16" r="4" fill="currentColor" stroke="none"/>`],
call:['Call 112',`<path d="M10.500 4.500 14 11l-3 3c1.600 3.200 3.800 5.400 7 7l3-3 6.500 3.500c-.3 3.500-2.500 6-5.500 6C13.500 27.500 4.500 18.500 4.500 10c0-3 2.500-5.200 6-5.500Z" fill="currentColor"/>`],
hospital:['Hospital',`<path d="M6 28V11l10-6.500L26 11v17M3.500 28h25M13.500 28v-5.500h5V28"/><path d="M16 11v7M12.500 14.500h7" stroke-width="3"/>`],
doctor:['Doctor',`<path d="M8 4.500H5.500V12a6 6 0 0 0 12 0V4.500H15M11.500 18v3.500a6 6 0 0 0 12 0V18"/><circle cx="23.500" cy="14.500" r="3.500" fill="currentColor" stroke="none"/>`],
temp:['Temperature',`<path d="M12.500 18V7.500a3.500 3.500 0 0 1 7 0V18a6 6 0 1 1-7 0Z"/><circle cx="16" cy="22.800" r="3" fill="currentColor" stroke="none"/><path d="M16 12v9M23 8h3.500M23 13h3.500"/>`],
water:['Water',`<path d="M7 6h18l-2.300 21.500H9.300Z"/><path d="M8.400 14.500c2.600-1.800 5-1.800 7.600 0s5 1.800 7.600 0L22.700 27.500H9.300Z" fill="currentColor" stroke="none"/>`],
weight:['Weight',`<path d="M5 9.500A4 4 0 0 1 9 5.500h14a4 4 0 0 1 4 4v13a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4Z"/><path d="M10 14.500a6.500 6.500 0 0 1 12 0Z" fill="currentColor"/>`],
height:['Height',`<path d="M8 4.500v23M4.500 4.500h7M4.500 27.500h7M20.500 27.500V17"/>${lf(20.500,18.500,13.500,0,.4)}${lf(20.500,25.500,7.5,60,.42)}`],
lock:['On this phone',`<path d="M6.500 14h19v13.500h-19ZM10.500 14v-3.500a5.500 5.500 0 0 1 11 0V14"/>${lf(16,24.500,7.8,0,.46)}`],
edit:['Edit',`<path d="M6 26l1.500-6L21 6.500l4.500 4.500L12 24.500Z"/><path d="M6 26l1.500-6 4.500 4.500Z" fill="currentColor"/>`],
sun:['Weather',`<circle cx="16" cy="16" r="5" fill="currentColor"/><path d="M16 4v2.500M16 25.500V28M4 16h2.500M25.500 16H28M7.500 7.500l1.800 1.800M22.700 22.700l1.800 1.800M24.500 7.500l-1.800 1.800M9.300 22.700l-1.800 1.800"/>`],
send:['Send',`<path d="M5 16 27 5l-6.500 22-5-8.500Z"/><path d="M27 5 15.500 18.500 5 16Z" fill="currentColor"/>`],
back:['Back',`<path d="M19.500 6 9.500 16l10 10"/>`],fwd:['Open',`<path d="M12.500 6l10 10-10 10"/>`]};
const ic=(n,s=28,a='')=>`<svg width="${s}" height="${s}" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" ${a} aria-hidden="true">${I[n][1]}</svg>`;

// ---------- the lamp ----------
const LAMP={green:['#46DB8B','home'],yellow:['#FFD541','eye'],red:['#FF7466','hospital']};
/** a lantern hung from a branch: the logo's roof over a light with a sign in it */
function lamp(kind,s,lit,len,d=0){const [col,gl]=LAMP[kind],g='g'+(++uid);
 return `<g><path d="M0 ${-len}V${-34*s}" stroke="var(--bark)" stroke-width="3" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
 <g transform="scale(${s})">${lit?`<defs><radialGradient id="${g}"><stop offset="0" stop-color="${col}" stop-opacity=".6"/><stop offset=".45" stop-color="${col}" stop-opacity=".22"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient></defs><circle class="halo" cx="0" cy="6" r="74" fill="url(#${g})"/>`:''}
 <g fill="var(--case)" stroke="var(--case)" stroke-linecap="round" stroke-linejoin="round"><circle cx="0" cy="6" r="26" stroke-width="2"/><path d="M-28 -7 0 -30 28 -7" fill="none" stroke-width="17"/></g><circle cx="0" cy="6" r="25" fill="#08281C"/><path d="M-28 -7 0 -30 28 -7L0 0Z" fill="#08281C"/><path d="M-28 -7 0 -30 28 -7" fill="none" stroke="#08281C" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
 ${lit?`<circle cx="0" cy="6" r="18.500" fill="none" stroke="${col}" stroke-width="2.500" opacity=".62"/><g class="lit"><circle cx="0" cy="6" r="20" fill="${col}"/><g transform="translate(-13 -7) scale(.8125)" fill="none" stroke="#08281C" color="#08281C" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">${I[gl][1]}</g></g>`
 :`<circle cx="0" cy="6" r="18.500" fill="none" stroke="${col}" stroke-width="2.500" opacity=".62"/><g transform="translate(-11 -5) scale(.6875)" fill="none" stroke="${col}" color="${col}" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round" opacity=".8">${I[gl][1]}</g>`}</g></g>`}
const lampDot=(k)=>`<svg width="36" height="36" viewBox="-26 -20 52 52" aria-hidden="true"><circle cx="0" cy="6" r="25" fill="#08281C"/><circle cx="0" cy="6" r="21" fill="${LAMP[k][0]}"/><g transform="translate(-13 -7) scale(.8125)" fill="none" stroke="#08281C" color="#08281C" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${I[LAMP[k][1]][1]}</g></svg>`;
const mark=(w)=>`<svg width="${w}" height="${f(w*130/192)}" viewBox="32 61 192 130" aria-hidden="true"><polyline points="48,152 128,82 208,152" fill="none" stroke="currentColor" stroke-width="32" stroke-linecap="round" stroke-linejoin="round"/><circle class="lit" cx="128" cy="163" r="28" fill="var(--glow)"/></svg>`;

// ---------- shared pieces ----------
const status=`<div class="st"><span>9:41</span><svg width="46" height="16" viewBox="0 0 46 16" fill="currentColor"><path d="M0 14 14 14 14 1ZM19 6q7-6 14 0l-7 8ZM38 3h7v11h-7Z"/></svg></div>`;
const T=[['home','Home'],['family','Family'],['chat','Care chat'],['history','History'],['settings','Settings']];
function tabs(on){const w=68.8;return `<nav class="tabs" data-on="${on}"><svg class="fill" width="360" height="84" viewBox="0 0 360 84"><path d="M0 14C60 2 120 16 180 9S300 2 360 13V84H0Z" fill="var(--surface)"/><path d="M0 14C60 2 120 16 180 9S300 2 360 13" fill="none" stroke="var(--bark)" stroke-width="3.500"/><path d="${sprig(24,9,11,28)+sprig(150,11,10,-30)+sprig(262,6,11,32)+sprig(338,9,10,-26)}" fill="var(--front)"/></svg>
 <div class="leaf" style="transform:translateX(${on*w}px)"><svg width="52" height="52" viewBox="0 0 100 100"><path d="${LEAF}" fill="var(--primary)"/></svg></div>
 ${T.map(([i,l],k)=>`<button class="${k===on?'on':''}" style="left:${8+k*w}px" aria-label="${l}"><i>${ic(i,29)}</i><span>${l}</span></button>`).join('')}</nav>`}
function person(n,cx,top,o={}){const w=o.w||60,h=w*1.06,pw=o.pw||74;
 return `<div class="pp pop" style="left:${cx-pw/2}px;top:${top}px;width:${pw}px;height:${h+34}px;--d:${o.d||0}ms"><div class="abs" style="left:${(pw-w)/2}px">${face(n,w,o.ring)}</div>
 ${o.ring?`<div class="abs" style="left:${pw/2+w/2-17}px;top:-3px;width:26px;height:26px;border-radius:13px;background:var(--jam);color:var(--jamon);display:grid;place-items:center">${ic(o.ring==='has'?'gene':'eye',19)}</div>`:''}
 <div class="plate" style="top:${h-5}px;width:${pw}px;padding:2px 0 3px"><b>${n}</b><span>${o.rel||P[n].rel}</span></div></div>`}
const head=(l,x,r='')=>`<div class="abs" style="top:32px;left:6px;right:8px;height:52px;display:flex;align-items:center;gap:4px"><button class="sb" style="height:48px;padding:0 8px;display:flex;align-items:center;gap:2px;font-size:18px">${ic('back',24)}${l}</button>${x}<div style="margin-left:auto;display:flex">${r}</div></div>`;

// ---------- 1 and 2: home ----------
function home(th){const xs=[43,111.5,180,248.5,317],who=['Kamla','Vinod','Kabir','Isha'];
 const rec=[['Kamla','Fever and headache','Today','yellow','Observe'],['Kabir','Scraped knee','Tuesday','green','Care at home'],['Vinod','Chest pain','2 December','red','Urgent']];
 return `<div class="ph ${th}" id="home-${th}">${status}
 <svg class="fill" width="360" height="800" viewBox="0 0 360 800" style="z-index:-1"><path d="${foliage([[20,10,62],[110,-14,70],[205,-10,64],[300,0,78],[360,70,54],[-8,96,40]],7,17)}" fill="var(--back)"/><path d="${dapple([[20,10,62],[110,-14,70],[205,-10,64],[300,0,78],[360,70,54],[-8,96,40]],8,14,.16)}" fill="var(--mid)" opacity=".55"/><path d="${foliage([[-6,-4,58],[92,-34,64],[190,-36,66],[356,0,58],[270,-34,60]],21,16)}" fill="var(--mid)"/><path d="${dapple([[-6,-4,58],[92,-34,64],[190,-36,66],[356,0,58],[270,-34,60]],22,14,.2)}" fill="var(--front)" opacity=".5"/><path d="${foliage([[-20,-22,50],[150,-52,60],[372,-20,46],[330,-50,60]],33,15)}" fill="var(--front)"/>
 <path d="${limb([372,44],[330,34],[280,52],[232,38],13,3)}" fill="var(--bark)"/><path d="${sprig(234,38,16,-70)+sprig(262,43,14,195)+sprig(252,41,14,-20)}" fill="var(--front)"/>
 <g transform="translate(302 128)"><g class="drop">${homeLamp(th)}</g></g></svg>
 <div class="abs d" style="left:16px;top:38px;font-size:32px;line-height:36px;font-weight:700;display:flex;align-items:center;gap:9px">sukoon</div>
 <h3 class="abs d" style="left:16px;top:92px;width:236px;font-size:32px;line-height:37px">Who is not feeling well today?</h3>
 <p class="abs mu" style="left:16px;top:207px;font-size:18px">Aaj kiski tabiyat theek nahi?</p>
 <svg class="abs" style="left:0;top:240px" width="360" height="110"><path d="${limb([-8,70],[90,84],[230,54],[368,72],11,6)}" fill="var(--bark)"/><path d="${sprig(77,72,15,8)+sprig(146,71,14,-12)+sprig(214,66,15,14)+sprig(283,66,14,-10)}" fill="var(--front)"/></svg>
 ${who.map((n,i)=>`<button class="abs pop" style="left:${xs[i]-31}px;top:244px;width:62px;--d:${150+i*50}ms;transform-origin:50% 66px">${face(n,60)}<b style="display:block;font-size:17px;line-height:22px;margin-top:8px">${n}</b></button>`).join('')}
 <button class="abs pop" style="left:${xs[4]-31}px;top:244px;width:62px;--d:350ms"><svg width="60" height="63.600" viewBox="0 -3 100 106"><path d="${LEAF}" fill="var(--raised)" stroke="var(--line)" stroke-width="3"/><g transform="translate(24 32) scale(1.62)" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round">${I.family[1]}</g></svg><b style="display:block;font-size:17px;line-height:22px;margin-top:8px">All 11</b></button>
 <button class="cta" style="top:360px">${ic('chat',30)}Start a care chat</button>
 <h4 class="abs d" style="left:16px;top:438px;font-size:23px;line-height:30px">Recent check-ins</h4>
 <svg class="abs" style="left:0;top:474px" width="90" height="236"><path d="M42 0C38 60 47 120 42 236" fill="none" stroke="var(--bark)" stroke-width="4.500" stroke-linecap="round"/></svg>
 ${rec.map((r,i)=>`<div class="abs" style="left:16px;right:10px;top:${476+i*78}px;height:72px;display:flex;align-items:center;gap:12px"><div style="flex:none">${face(r[0],54)}</div><div style="flex:1;min-width:0;line-height:23px"><b style="font-size:18px">${r[0]}</b> <span class="mu" style="font-size:16px;margin-left:4px">${r[2]}</span><div style="font-size:17px;line-height:22px">${r[1]}</div></div><div style="width:88px;flex:none;display:grid;justify-items:center;gap:1px"><span>${lampDot(r[3])}</span><b style="font-size:14px;line-height:18px;white-space:nowrap">${r[4]}</b></div></div>`).join('')}
 ${tabs(0)}</div>`}
/** the big hanging lamp is the brand's own mark, and the switch between night and day */
function homeLamp(th){const n=th==='dark',g='h'+(++uid);return `<path d="M0 -84V-34" stroke="var(--bark)" stroke-width="3"/><defs><radialGradient id="${g}"><stop offset="0" stop-color="#FFC27D" stop-opacity="${n?.62:.85}"/><stop offset=".4" stop-color="#FFC27D" stop-opacity="${n?.2:.3}"/><stop offset="1" stop-color="#FFC27D" stop-opacity="0"/></radialGradient></defs><circle class="halo" cx="0" cy="14" r="${n?118:72}" fill="url(#${g})"/><g transform="translate(-51.200 -56) scale(.4)"><polyline points="48,152 128,82 208,152" fill="none" stroke="${n?'#F2FAEA':'#0F5C40'}" stroke-width="32" stroke-linecap="round" stroke-linejoin="round"/><circle class="lit" cx="128" cy="163" r="28" fill="${n?'#FFC98C':'#F59A45'}"/></g>`}

// ---------- 3 and 4: the tree ----------
/** the part of a cubic from t to its end, so a traced line keeps to the middle of its limb */
function rest(p0,p1,p2,p3,t){const m=(a,b)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],a=m(p0,p1),b=m(p1,p2),c=m(p2,p3),d=m(a,b),e=m(b,c),g=m(d,e),q=v=>f(v[0])+' '+f(v[1]);return `M${q(g)}C${q(e)} ${q(c)} ${q(p3)}`}
const CR1=[[40,70,96],[180,30,110],[320,70,96],[60,190,80],[300,190,82],[180,150,96],[20,270,50],[345,268,46]],CR2=[[4,150,46],[92,196,44],[352,140,48],[262,204,44],[178,206,34],[26,232,40],[338,226,40],[-6,60,44],[368,40,46]];
function tree(th){const top=i=>8+i*126,Y=84,row=(i)=>[1140,860,560,260][i];
 const who=[['Isha',99,0,'watch'],['Kabir',197,0,'watch'],['Tara',295,0,'watch'],['Suresh',48,1],['Rajesh',158,1,'has'],['Meena',236,1],['Vinod',100,2,'has'],['Kamla',178,2],['Shanta',306,2],['Raghu',90,3],['Savitri',204,3,'has']];
 const bark=[limb([147,526],[150,490],[145,450],[147,414],36,17),limb([147,520],[140,512],[118,514],[96,524],20,4),limb([147,520],[156,510],[180,514],[204,524],20,4),
  limb([147,416],[147,384],[106,392],[100,346],19,14), limb([100,304],[112,302],[126,292],[139,292],12,12),limb([178,304],[166,302],[152,296],[139,294],7,8),limb([90,424],[108,424],[126,420],[147,418],8,9),limb([204,424],[186,424],[168,420],[147,418],12,12),
  limb([139,294],[139,262],[156,262],[158,220],17,13),limb([139,286],[137,246],[56,272],[48,224],11,6),
  limb([158,176],[172,176],[184,170],[197,170],12,12),limb([236,176],[222,176],[210,172],[197,170],7,8),
  limb([197,171],[197,150],[197,130],[197,98],15,11),limb([197,162],[194,116],[106,146],[99,98],13,10),limb([197,162],[200,116],[288,146],[295,98],13,10),
  limb([306,526],[300,470],[312,410],[306,346],24,13),limb([306,518],[312,510],[326,516],[340,524],12,3),limb([306,518],[298,510],[286,516],[272,524],12,3),limb([306,300],[306,216],[240,268],[236,220],13,7)].join('');
 const roots=['M20 200C16 300 28 400 20 520','M33 210C39 330 27 420 35 520','M346 200C352 300 339 400 349 520','M262 236C258 300 268 420 258 520','M251 230C254 290 246 340 251 392','M50 210C54 260 46 300 51 352'];
 const sap='M204 424C186 424 168 420 147 418L147 416C147 384 106 392 100 346L100 304C112 302 126 292 139 292L139 294C139 262 156 262 158 220L158 176C172 176 184 170 197 170';
 const dots=['M197 160L197 104',rest([197,162],[194,116],[106,146],[99,98],.3),rest([197,162],[200,116],[288,146],[295,98],.3)];
 return `<div class="ph ${th}" id="tree-${th}">${status}
 <svg class="fill" width="360" height="800" viewBox="0 0 360 800" style="z-index:-2"><path d="${foliage(CR1,5,20)}" fill="var(--back)"/><path d="${dapple(CR1,6,16,.16)}" fill="var(--mid)" opacity=".5"/><path d="${foliage(CR2,11,17)}" fill="var(--mid)"/><path d="${dapple(CR2,12,15,.24)}" fill="var(--front)" opacity=".42"/></svg>
 <div class="abs" style="left:16px;top:32px"><h3 class="d" style="font-size:27px;line-height:32px">Our family</h3><p class="mu" style="font-size:16px;line-height:19px">11 people, four generations</p></div>
 <button class="abs sb" aria-label="Add a person" style="right:14px;top:34px;height:48px;padding:0 14px 0 11px;border-radius:24px 9px 24px 9px;background:var(--primary);color:var(--onp);display:flex;align-items:center;gap:7px;font-size:18px">${ic('add',27)}Add</button>
 <div class="abs grow" style="left:0;top:${Y}px;width:360px;height:524px;z-index:-1"><svg width="360" height="524" viewBox="0 0 360 524">
 <path d="${roots.join('')}" fill="none" stroke="var(--bark)" stroke-width="2.600" stroke-linecap="round" opacity=".6"/>
 <path d="${bark}" fill="var(--bark)"/><path d="M150 516C152 490 149 460 151 436M308 516C304 470 315 410 309 360" fill="none" stroke="var(--bark2)" stroke-width="3" stroke-linecap="round" opacity=".6"/>
 <path d="${[[8,118,18,40],[20,96,16,70],[350,120,18,-50],[346,140,16,-80],[247,120,15,20],[146,118,15,-24],[84,250,14,10],[70,246,15,-50],[262,244,15,30],[276,246,13,-30],[214,246,13,30],[336,214,15,30],[128,380,14,-40],[176,384,14,36]].map(a=>sprig(...a)).join('')}" fill="var(--front)"/>
 ${[[147,418],[139,293],[197,170]].map(([x,y])=>`<circle cx="${x-4}" cy="${y+1}" r="4.500" fill="var(--fig)"/><circle cx="${x+4}" cy="${y+1}" r="4.500" fill="var(--fig)"/>`).join('')}
 <path class="sap" pathLength="1" d="${sap}" fill="none" stroke="var(--sapcase)" stroke-width="8.500" stroke-linecap="round" stroke-linejoin="round"/><path class="sap" pathLength="1" d="${sap}" fill="none" stroke="var(--jam)" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round"/>
 <g class="late" style="--d:2350ms">${dots.map(d=>`<path d="${d}" fill="none" stroke="var(--sapcase)" stroke-width="7.500" stroke-linecap="round"/><path d="${d}" fill="none" stroke="var(--jam)" stroke-width="5" stroke-linecap="round" stroke-dasharray=".1 9"/>`).join('')}</g></svg></div>
 ${who.map(([n,x,r,g],k)=>person(n,x,Y+top(r),{ring:g||'',d:row(r)+(k%3)*45})).join('')}
 <div class="abs" style="left:0;top:588px;width:360px;height:212px"><svg class="fill" width="360" height="212"><path d="M0 18C50 4 110 2 160 9S290 18 360 6V212H0Z" fill="var(--ground)"/></svg>
 <div class="abs" style="left:14px;top:18px;display:flex;gap:8px"><button class="chip on">${ic('gene',21)}Diabetes</button><button class="chip">High BP</button><button class="chip">Thyroid</button></div>
 <p class="abs" style="left:16px;right:12px;top:67px;font-size:17px;line-height:23px">Savitri, Vinod and Rajesh have diabetes. Watch Isha, Kabir and Tara for early signs.</p></div>
 ${tabs(1)}</div>`}

// ---------- 5: care chat ----------
function chat(){const posture=(a,dr)=>`<svg width="46" height="42" viewBox="4 0 46 42" aria-hidden="true"><path d="M19 41C19 34 ${19+dr*.2} 30 ${19+dr*.5} 25" stroke="var(--bark)" stroke-width="3" fill="none" stroke-linecap="round"/><path d="${sprig(19+dr*.5,26,22,a,.44)}" fill="${['var(--primary)','#9FD98C','#7FB982'][dr/8]}"/></svg>`;
 const N=8,done=3;let vine='';for(let i=0;i<N;i++){const x=30+i*42.5,up=i%2===0;vine+=`<path class="${i<done?'sprout':''}" style="--d:${200+i*90}ms;transform-origin:50% ${up?100:0}%" d="${sprig(x,up?19:21,i<done?17:i===done?12:9,up?24:156,.42)}" fill="${i<done?'var(--primary)':'none'}" stroke="${i<done?'none':i===done?'var(--primary)':'#7DB894'}" stroke-width="2"/>`}
 return `<div class="ph dark" id="chat">${status}
 <svg class="fill" width="360" height="800" style="z-index:-1"><path d="${foliage([[0,0,70],[120,-22,64],[250,-20,70],[360,10,66]],9,16)}" fill="var(--back)"/></svg>
 ${head('Wapas',`<div style="margin-left:4px">${face('Kamla',44)}</div><div style="margin-left:6px;line-height:20px"><b style="font-size:19px">Kamla</b><div class="mu" style="font-size:15px;line-height:17px">Dadi, 71</div></div>`,`<button class="ic48" aria-label="Read Sukoon's messages aloud">${ic('speaker',27)}</button>`)}
 <div class="abs" style="left:0;top:86px;width:360px;height:74px"><svg class="fill" width="360" height="74"><path d="${limb([-6,8],[60,14],[110,2],[166,10],8,3)}" fill="var(--bark)"/><path d="${sprig(164,10,12,60)+sprig(8,9,11,-20)}" fill="var(--front)"/><g transform="translate(34 47)">${lamp('green',.62,0,38)}</g><g transform="translate(85 47)">${lamp('yellow',.62,0,38)}</g><g transform="translate(136 47)">${lamp('red',.62,0,41)}</g></svg>
 <div class="abs" style="left:178px;right:10px;top:10px"><b style="font-size:18px;line-height:22px;display:block">Sun rahe hain…</b><span class="mu" style="font-size:15px;line-height:18px;display:block">Jab Sukoon ko yakeen hoga, tab batti jalegi</span></div></div>
 <svg class="abs" style="left:0;top:164px" width="360" height="40" role="img" aria-label="8 mein se 3 sawaal ho gaye"><path d="M14 20C60 14 100 26 180 20S300 14 346 20" stroke="var(--bark)" stroke-width="3.500" fill="none" stroke-linecap="round"/>${vine}</svg>
 <p class="abs mu" style="left:16px;top:203px;font-size:15px;line-height:20px">8 mein se 3 sawaal ho gaye</p>
 <div class="abs" style="left:16px;right:16px;top:230px;height:42px;display:flex;align-items:center;gap:9px;font-size:15px;line-height:18px"><span style="color:var(--primary)">${ic('ai',24)}</span><span>Smart chat by AI — not a doctor<br><span class="mu">AI se baatcheet — doctor nahi</span></span></div>
 <div class="bub s" style="top:284px;width:196px">Takleef kahan hai aur kaisi lag rahi hai?</div>
 <div class="bub u" style="top:363px;width:222px">Sar bhaari hai aur poore badan mein dard hai</div>
 <div class="bub s late" style="top:442px;width:244px;--d:500ms">Takleef kitni hai? Kya roz ke kaam kar paa rahe hain?</div>
 ${[['Halki','kaam ho rahe hain',0,0],['Thodi zyada','aaram chahiye',52,8],['Bahut zyada','kaam nahi ho rahe',118,16]].map((o,i)=>`<button class="opt pop" style="top:${524+i*65}px;--d:${650+i*50}ms">${posture(o[2],o[3])}<span style="line-height:22px"><b style="display:block">${o[0]}</b><span style="font-size:17px">${o[1]}</span></span></button>`).join('')}
 <div class="abs" style="left:0;right:0;bottom:0;height:76px"><svg class="fill" width="360" height="76"><path d="M0 8C70 0 130 12 200 5S320 2 360 8V76H0Z" fill="var(--surface)"/></svg>
 <div class="abs" style="left:14px;top:16px;width:272px;height:48px;border-radius:24px 10px 24px 10px;border:2px solid var(--edge);background:var(--bg);display:flex;align-items:center;padding:0 4px 0 16px;justify-content:space-between;font-size:17px"><span class="mu">Apne shabdon mein…</span><span class="ic48" style="width:42px">${ic('mic',26)}</span></div>
 <button class="abs" aria-label="Bhejein" style="right:12px;top:16px;width:52px;height:48px;border-radius:24px 10px 24px 10px;background:var(--primary);color:var(--onp);display:grid;place-items:center">${ic('send',26)}</button></div></div>`}

// ---------- 6: result, yellow, Hindi ----------
function result(){const li=(i,t)=>`<div style="display:flex;gap:12px;align-items:flex-start"><span style="flex:none;margin-top:1px;color:var(--primary)">${ic(i,27)}</span><span>${t}</span></div>`;
 return `<div class="ph light" id="result" lang="hi">${status}
 <svg class="fill" width="360" height="800" style="z-index:-1"><path d="${foliage([[-10,20,74],[90,-20,70],[270,-24,74],[366,24,70],[180,-30,70]],13,17)}" fill="var(--back)"/><path d="${foliage([[-24,0,56],[60,-44,60],[384,0,56],[300,-46,60]],15,15)}" fill="var(--mid)"/></svg>
 ${head('वापस',`<div style="margin-left:4px">${face('Kamla',44)}</div><b style="font-size:19px;margin-left:8px">कमला का नतीजा</b>`)}
 <svg class="abs" style="left:0;top:84px;z-index:-1" width="360" height="190"><path d="${limb([-10,14],[90,28],[240,2],[370,16],13,8)}" fill="var(--bark)"/><path d="${[[34,18,16,-30],[104,17,15,24],[232,11,16,-20],[322,12,15,30],[128,20,14,160]].map(a=>sprig(...a)).join('')}" fill="var(--front)"/>
 <g transform="translate(62 76)">${lamp('green',.95,0,62)}</g><g transform="translate(298 76)">${lamp('red',.95,0,64)}</g><g transform="translate(180 96)"><g class="drop">${lamp('yellow',1.5,1,84)}</g></g></svg>
 <div class="abs mu sb" style="left:8px;width:108px;top:198px;text-align:center;font-size:16px;line-height:20px">घर पर देखभाल</div><div class="abs mu sb" style="right:8px;width:108px;top:198px;text-align:center;font-size:16px;line-height:20px">अस्पताल</div>
 <h3 class="abs d" style="left:0;right:0;top:234px;text-align:center;font-size:33px;line-height:46px">ध्यान से नज़र रखें</h3>
 <p class="abs" style="left:18px;right:14px;top:284px;font-size:18px;line-height:27px;text-align:center;text-wrap:balance">आपके कुछ जवाबों से लगता है कि इस पर ध्यान रखना ज़रूरी है, हालाँकि अभी कोई इमरजेंसी नहीं लग रही।</p>
 <div class="abs" style="left:12px;right:12px;top:358px;height:226px;border-radius:46px 14px 46px 14px;background:var(--surface);padding:16px 14px 0 18px"><h4 class="d" style="font-size:23px;line-height:32px;margin:0 0 5px 6px">क्या करें</h4><div style="display:grid;gap:9px;font-size:18px;line-height:26px">${li('doctor','अपनी परेशानी के बारे में डॉक्टर से बात करें।')}${li('water','पहले की तरह पानी पिएँ, जब तक डॉक्टर ने कम पानी पीने को न कहा हो।')}${li('pill','कोई दवा शुरू करने से पहले डॉक्टर या दवा देने वाले से पूछें।')}</div></div>
 <div class="abs" style="left:18px;right:14px;top:602px"><h4 class="d" style="font-size:22px;line-height:31px">इन पर ध्यान दें</h4><p style="font-size:18px;line-height:26px">साँस लेने में दिक्कत, सीने में दर्द, बेहोशी या अचानक कमज़ोरी हो तो तुरंत मदद लें।</p></div>
 <button class="cta" style="top:714px;font-size:19px">${ic('report',28)}डॉक्टर के लिए सहेजें</button></div>`}

// ---------- 7: a person's page ----------
function member(){const fact=(i,l,v)=>`<div style="display:flex;gap:11px;align-items:center;height:54px"><span style="color:var(--primary);flex:none">${ic(i,28)}</span><span style="line-height:20px"><span class="mu" style="font-size:15px;display:block;line-height:17px">${l}</span><b style="font-size:18px">${v}</b></span></div>`;
 const ch=[['Savitri',44],['Vinod',134],['Rajesh',224],['Kabir',314]];
 return `<div class="ph dark" id="member">${status}
 <svg class="fill" width="360" height="800" style="z-index:-1"><path d="${foliage([[20,60,86],[130,10,70],[-10,180,56],[230,-20,64],[340,-10,60]],17,18)}" fill="var(--back)"/><path d="${foliage([[-6,40,60],[70,0,54],[-20,150,40],[170,-34,50]],19,16)}" fill="var(--mid)"/><path d="${limb([-10,214],[90,226],[230,204],[372,220],15,6)}" fill="var(--bark)"/><path d="${[[150,215,17,30],[18,216,16,-26],[344,214,15,24],[246,216,14,-28],[170,218,14,150]].map(a=>sprig(...a)).join('')}" fill="var(--front)"/></svg>
 ${head('Back','',`<button class="sb" style="height:48px;padding:0 10px;display:flex;align-items:center;gap:6px;font-size:18px">${ic('edit',24)}Edit</button>`)}
 <div class="abs pop" style="left:14px;top:86px;--d:80ms;transform-origin:50% 100%">${face('Kabir',122)}</div>
 <div class="abs" style="left:152px;top:98px;right:12px"><h3 class="d" style="font-size:36px;line-height:42px">Kabir</h3><p style="font-size:18px;line-height:24px">Brother, 14</p><p class="mu" style="font-size:17px;line-height:22px">Child of Rajesh and Meena</p></div>
 <button class="cta" style="top:240px">${ic('chat',30)}Start a care chat</button>
 <div class="abs" style="left:0;right:0;top:314px;height:186px"><svg class="fill" width="360" height="186"><path d="M0 9C70 0 130 12 200 6S310 0 360 8V178C300 188 230 176 160 182S50 188 0 179Z" fill="var(--jamwash)"/></svg><p style="position:relative;padding:14px 16px 0;font-size:18px;line-height:24px">Family history: watch for early signs of <b style="color:var(--jam)">diabetes</b></p>
 <svg class="abs" style="left:0;top:66px" width="360" height="110"><path class="sap" style="animation-delay:500ms" pathLength="1" d="M44 34C80 44 100 24 134 34S190 44 224 34" stroke="var(--jam)" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M256 35L284 35" stroke="var(--jam)" stroke-width="5" stroke-linecap="round" stroke-dasharray=".1 10"/></svg>
 ${ch.map(([n,x],i)=>`<div class="abs" style="left:${x-40}px;width:80px;top:70px;text-align:center;display:grid;justify-items:center">${face(n,56,i<3?'has':'watch')}<b style="font-size:17px;line-height:21px;margin-top:4px">${n}</b><span class="mu" style="font-size:15px;line-height:17px">${i<3?P[n].rel:'Keep watch'}</span></div>`).join('')}</div>
 <h4 class="abs d" style="left:16px;top:512px;font-size:23px;line-height:30px">Health at a glance</h4>
 <div class="abs" style="left:16px;right:10px;top:546px;display:grid;grid-template-columns:1fr 1fr;column-gap:10px">${fact('weight','Weight','48 kg')}${fact('height','Height','160 cm')}${fact('drop','Blood group','B+')}${fact('allergy','Allergies','Peanuts')}${fact('doctor','Conditions','Asthma')}${fact('pill','Medicines','Inhaler')}</div>
 <div class="abs" style="left:12px;right:12px;top:718px;height:68px;border-radius:34px 12px 34px 12px;background:var(--surface);display:flex;align-items:center;gap:12px;padding:0 14px 0 18px"><span>${lampDot('green')}</span><div style="flex:1;line-height:22px"><b style="font-size:18px">Care at home</b><div style="font-size:17px">Scraped knee, Tuesday</div></div>${ic('fwd',24)}</div></div>`}

// ---------- the board ----------
const S=[['Home, night',home('dark')],['Home, day',home('light')],['Family tree, night',tree('dark')],['Family tree, day',tree('light')],['Care chat, asking in Hinglish',chat()],['Result, yellow, in Hindi',result()],["One person's page",member()]];
row.innerHTML=S.map(([t,h])=>`<div class="col">${h}<h2>${t}</h2></div>`).join('');
icons.innerHTML=Object.entries(I).filter(([k])=>k!=='back'&&k!=='fwd').map(([k,[l]])=>`<div>${ic(k,64)}${l}</div>`).join('');
const sw=a=>`<div class="sw">${a.map(([c,n])=>`<div><i style="background:${c}"></i>${n}</div>`).join('')}</div>`;
sys.innerHTML=`<h3>Colours with a job</h3>`+sw([['#D6F09A','Child'],['#9FD98C','Adult'],['#5FB583','Elder'],['#0F5C40','Day'],['#0C3828','Night'],['#93704A','Bark'],['#76338F','Runs in family']])+`<h3>Lamps, always in a dark lantern with a sign and words</h3><div style="display:flex;justify-content:space-between;margin-top:8px">${[['green','Care at home'],['yellow','Observe'],['red','Urgent']].map(([k,w],i)=>`<div style="display:flex;align-items:center;gap:12px;font:700 18px Mukta"><svg width="76" height="84" viewBox="-38 -44 76 84"><g class="drop" style="--d:${i*120}ms">${lamp(k,1.05,1,44).replace('r="74"','r="46"')}</g></svg>${w}</div>`).join('')}</div>`;
// film strips: the same screens stopped part way
const mini=(h,x,y,w,hh,k)=>`<div class="mini" style="width:${w*k}px;height:${hh*k}px"><div style="transform:scale(${k}) translate(${-x}px,${-y}px);transform-origin:0 0">${h.replace(/ id="(tree|result|home)[^"]*"/,'')}</div></div>`;
const TT=[420,800,1250,2000,2900],LT=[60,780,1700];
film.innerHTML=`<div><h3>The tree grows from the eldest up, then the family line lights</h3><div class="fr">${TT.map(t=>`<div data-t="${t}">${mini(tree('dark'),0,86,360,502,.4)}</div>`).join('')}</div></div><div><h3>The lamp drops, catches and holds</h3><div class="fr">${LT.map(t=>`<div data-t="${t}">${mini(result(),0,28,360,251,.8)}</div>`).join('')}</div></div><div style="width:440px"><h3>Laila for headings, Mukta for reading</h3><div style="font:700 46px/58px Laila;white-space:nowrap">Kaise hain? <span lang=hi>कैसे हैं?</span></div><p style="font-size:20px;line-height:29px;margin-top:8px">One pen drew both scripts, so English, Hinglish and <span lang=hi>हिन्दी</span> sit on the same line. Reading text starts at 17 px. <span lang=hi>पढ़ने वाला लिखा 17 px से शुरू होता है।</span></p></div><div><h3>The tab leaf leans, slides, settles</h3><div class="fr" style="flex-direction:column;gap:7px">${[0,.55,1].map(p=>`<div data-tab="${p}">${mini(home('light'),0,714,360,86,.72)}</div>`).join('')}</div></div>`;
function stops(){film.querySelectorAll('[data-t]').forEach(e=>e.getAnimations({subtree:true}).forEach(a=>{a.pause();a.currentTime=+e.dataset.t}));
 film.querySelectorAll('[data-tab]').forEach(e=>{const p=+e.dataset.tab,l=e.querySelector('.leaf'),b=e.querySelectorAll('.tabs button');l.style.transform=`translateX(${p*68.8}px)`;if(p>0&&p<1){l.style.setProperty('--lean','14deg');l.classList.add('sway')}if(p>0)b[0].classList.remove('on');if(p===1)b[1].classList.add('on')})}
requestAnimationFrame(stops);
// tab leaf: it slides along the branch, leaning into the move, and can be sent elsewhere mid-way
document.querySelectorAll('#row .tabs').forEach(n=>{let cur=+n.dataset.on;const leaf=n.querySelector('.leaf'),b=[...n.querySelectorAll('button')];
 b.forEach((x,i)=>x.onclick=()=>{if(i===cur)return;leaf.style.setProperty('--lean',(i>cur?14:-14)+'deg');leaf.classList.add('sway');clearTimeout(n.t);n.t=setTimeout(()=>leaf.classList.remove('sway'),170);b[cur].classList.remove('on');cur=i;x.classList.add('on');leaf.style.transform=`translateX(${i*68.8}px)`})});
rAll.onclick=()=>{document.body.classList.remove('play');void document.body.offsetWidth;document.body.classList.add('play');requestAnimationFrame(stops)};
