'use strict'
const themes=(()=>{
const schemes=[
 // name | paper, text, primary, sun, horizon, middle distance, land, foreground
 ['Rosewood','fff8f1 452f31 a63e4b ffa66e f1cab5 d89b88 598369 244e41'],
 ['Sea Glass','eefaf8 103e42 006c6c ffc877 b1e5df 72c6be 298f92 14505a'],
 ['Apricot Mesa','fff2df 542b20 9b3f1e ffad39 f5c299 e89361 c76140 793b34'],
 ['Cherry Blossom','fff0f4 55223c a52d60 ff9fa5 f5c8d9 c899bd a06790 703957'],
 ['Blue Hour','edf5ff 172e53 2853a2 ffd476 bdd9f3 8ab0da 4d79af 274672'],
 ['Honey Meadow','fffae3 473b18 815408 f9c335 e9da8e c4c86b 89a158 465f3e'],
 ['Amethyst Lake','f6f2ff 382757 6b42a2 ffb99f d8c9ef b09bd2 8262b3 483266'],
 ['Glacier','eff8fc 1d3745 145c7a f3bf77 c0e4ec 8cb9d3 447e9b 214960'],
 ['Olive Grove','f3f5e7 323921 496021 e7a552 d9d9a5 b7bd7d 819351 354932'],
 ['Coconut Coast','fff8ed 50322f b04031 ff8566 f4c39b 89d7ca 3baaa7 115d61'],
 ['Ember Pines','271d23 fceee7 ffad91 ff9865 8a494c 653c43 402d3a 140f19'],
 ['Midnight Tide','081e2c e0f8fb 65ddd0 b6fbef 267086 1c516c 14384e 05101c'],
 ['Copper Canyon','2b1c1a ffe9d7 ffb267 ffa64c b25932 89412e 58292a 180e12'],
 ['Plum Moon','28182c ffe6f5 ff95c8 ffd0e6 a45285 784371 4e3158 170f23'],
 ['Electric City','10132e ebecff 97b4ff f697e9 644899 433975 28234e 070920'],
 ['Firefly Field','192419 f2f5d8 d5e682 fff0a3 68733a 414f2f 293827 0b150f'],
 ['Velvet Sky','1f1936 f6eeff c9a4ff fdcdff 875cb6 53458a 3d3263 100c21'],
 ['Aurora','0b2228 dffbf8 65f2bb a6ffe2 358685 205975 133c50 05111e'],
 ['Espresso','241c18 fff1db edc695 ffd89b 967451 684835 493227 120e0e'],
 ['Black Pearl','111317 f3f4fa e0e5f2 fafafa 858994 555966 30333d 06070b']
].map(([name,colors],i)=>{
 const [paper,ink,accent,sun,far,mid,near,front]=colors.split(' ').map(c=>'#'+c)
 return {name,paper,ink,accent,sun,far,mid,near,front,i,night:i>=10,id:String(i+1).padStart(2,'0')}
})
function vars(t){
 const {ink,paper,accent,sun,night}=t
 return '--portrait-hue:'+t.far+';--portrait-edge:'+t.mid+';--ink:'+ink+';--paper:'+paper+';--green:'+accent+';--sun:'+sun+';--on:'+(night?paper:'#fff')+';--surface:color-mix(in srgb,var(--paper),'+(night?'var(--ink) 6%':'white 72%')+');--line:color-mix(in srgb,var(--paper),var(--ink) 17%);--tint:color-mix(in srgb,var(--paper),var(--green) 13%);--muted:color-mix(in srgb,var(--paper),var(--ink) 76%);color-scheme:'+(night?'dark':'light')
}
function scene(t,hero=false){
 const {sun,far,mid,near,front,paper,night,accent}=t
 const k=t.i%10
 const p=(c,d)=>'<path fill="'+c+'" d="'+d+'"/>'
 const circle=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
 const line=(c,d,w=2)=>'<path fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" d="'+d+'"/>'
 const at=(x,y,s,art)=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+art+'</g>'
 const pine=(x,y,h,c)=>at(x,y,h/60,p(c,'M0 -60L-8 -40 -4 -41 -12 -26 -7 -28 -16 -11 -9 -14 -18 -4 -2 -7 -2 0H2V-7L18 -4 9 -14 16 -11 7 -28 12 -26 4 -41 8 -40Z'))
 const cactus=(x,y,s,c)=>at(x,y,s,line(c,'M0 0V-56M0 -18Q-15 -18 -15 -32V-39M0 -29Q14 -29 14 -42V-48',8))
 const tree=(x,y,h,c)=>at(x,y,h/65,p(c,'M0 -65Q-17 -35 -7 -12C-3 -6 -2 -10 -2 0H2V-8Q17 -16 0 -65'))
 const house=(x,y,s,c)=>at(x,y,s,p(c,'M-17 0V-20H-22L0 -37 22 -20H17V0Z')+p(sun,'M-11 -16h6v7h-6ZM5 -16h6v7H5Z'))
 const palms=(x,y,s,c)=>at(x,y,s,p(c,'M0 0Q3 -68 35 -96Q9 -56 11 0ZM32 -91Q-10 -84 -12 -53Q2 -68 32 -91Q-10 -102 -30 -82Q3 -94 32 -91Q-3 -129 -23 -100Q1 -110 32 -91Q21 -129 53 -134Q37 -113 32 -91Q65 -126 89 -93Q60 -106 32 -91Q78 -90 68 -48Q58 -69 32 -91Q42 -68 21 -50Q29 -76 32 -91'))
 const boat=(x,y,s)=>at(x,y,s,p(front,'M-20 0H20L12 7H-11Z')+p(night?sun:paper,'M0 -38V-3H-16ZM4 -26L18 -3H4Z'))
 const water=()=>p(near,'M0 108H440V160H0Z')+Array.from({length:12},(_,i)=>line(i%2?mid:sun,'M'+(249+(i*21)%70)+' '+(110+i*4)+'h'+(16+i*5%36),1.6)).join('')
 const hill=p(far,'M0 107Q75 63 148 96T288 88T440 79V160H0Z')+p(mid,'M0 94Q123 132 217 98T440 106V160H0Z')+p(near,'M0 138Q100 89 262 122T440 101V160H0Z')
 let art=''
 if(night){
  for(let j=0;j<34;j++){
   const x=(j*83+27)%427,y=7+(j*j*11)%96
   art+=j%7?circle(x,y,.7+(j%3)*.4,sun):p(sun,'M'+x+' '+y+'l1 4 4 1 -4 1 -1 4 -1 -4 -4 -1 4 -1Z')
  }
 }
 art+=circle(284,63,night?29:35,sun)
 if(night&&[1,3,5,9].includes(k))art+=circle(273,53,26,paper)
 if(!night)art+=line(front,'M154 43q7 -1 11 5 3 -7 10 -8m12 -17q5 0 8 4 2 -5 7 -6m-1 24q5 0 7 3 2 -4 6 -5',2.3)
 if(k===0||k===6||k===7||k===3){
  art+=p(far,'M0 112L92 78 118 84 196 37 264 96 308 84 390 50 440 84V160H0Z')+p(mid,'M0 93L76 107 152 73 244 109 357 64 440 95V160H0Z')
  if(k===7||k===6)art+=p(night?accent:paper,'M151 64L196 37 239 74 211 62 212 70 188 55 182 65 175 58Z')
  if(k===7&&night)art+='<g opacity=".65">'+p('#3ee3a8','M0 10Q97 96 203 16Q82 124 0 38Z')+p('#a899fb','M0 42Q110 85 165 26Q73 98 0 51Z')+'</g>'
  if(k===6||k===7)art+=water()+p(front,'M0 138L84 115 176 134 231 160H0ZM312 160L362 129 440 111V160Z')
  else art+=p(near,'M0 152Q138 80 242 126T440 86V160H0Z')+p(front,'M0 155Q201 164 329 122L440 95V160H0Z')
  if(k===7)art+=p(far,'M104 139L136 116H164L196 139Z')+p(near,'M136 116L140 139H104Z')+p(far,'M304 124L319 111 348 119 357 124Z')
  if(k===6)art+=boat(265,125,.75)+pine(394,138,82,front)+pine(353,150,43,front)+pine(134,149,59,front)
  if(k===0)art+=pine(302,140,48,near)+pine(330,141,76,near)+pine(359,140,105,front)+pine(398,140,121,front)+pine(420,135,74,front)
  if(k===3){
   art+=line(front,'M437 2Q387 16 356 45T251 30M368 41Q360 61 316 73M388 23L358 12',7)
   for(let j=0;j<60;j++){
    let x=236+j*31%197,y=28+Math.sin((x-230)/42)*18+(j*17%34)-15
    art+=circle(x,y,5+j%7,[near,accent,mid,sun,far][j%5])
   }
   art+=p(front,'M324 139V103H299Q319 97 340 79Q352 94 382 101L358 103V139Z')+p(sun,'M332 113h5v10h-5Zm11 0h5v10h-5Z')
  }
 }
 if(k===1||k===9){
  art+=p(far,'M0 95L75 87 117 99 183 88 220 104 333 102 378 76 440 87V124H0Z')+p(mid,'M0 97Q135 92 214 106T440 86V126H0Z')+water()
  art+=p(front,'M0 155L112 140 157 148 184 160H0ZM282 160L323 129 381 102 440 110V160Z')
  if(k===1)art+=boat(205,127,.87)+at(376,111,.85,p(night?far:paper,'M-17 0L-10 -70H10L17 0Z')+p(front,'M-18 -70V-77H18V-70ZM-12 -77V-96H12V-77ZM-19 -96L0 -110 19 -96Z')+p(sun,'M-7 -92H7V-80H-7Z')+p(near,'M-13 -48H13L14 -32H-14Z'))
  else art+=palms(367,136,.97,front)+palms(316,150,.63,front)+boat(190,132,.7)
 }
 if(k===2)art+=p(far,'M0 60H97V81L143 92 169 91 185 61H209L228 97 272 104 361 76 440 77V160H0Z')+p(mid,'M0 75L105 90 120 112 290 121 315 93 330 84 343 38H386L399 84 440 88V160H0Z')+p(near,'M0 135Q120 86 259 133L440 103V160H0Z')+p(front,'M120 160Q297 146 440 119V160Z')+cactus(384,143,1.3,front)+cactus(332,151,.73,front)
 if(k===4){
  for(const [z,c] of [far,mid,near,front].entries()){
   for(let j=0;j<18;j++){
    const x=j*26-z*9,h=22+((j*17+z*31)%55)*(1-z*.25)+((j===14&&z===1)?47:0)
    art+=p(c,'M'+x+' 160v-'+h+'h28v'+h+'Z')
    if(z===1&&j===14)art+=line(c,'M'+(x+12)+' 15V90',4)
    if(z>1)for(let w=8;w<h-4;w+=10)if((w+j)%3)art+=p(sun,'M'+(x+7)+' '+(160-w)+'h4v4h-4Zm10 0h4v4h-4Z')
   }
  }
 }
 if(k===5||k===8){
  art+=hill+p(front,'M0 154Q130 173 274 142T440 127V160H0Z')
  if(k===8)art+=house(325,115,1.04,front)+house(367,116,.7,front)+tree(391,120,89,front)+tree(283,123,58,front)+tree(249,127,44,front)
  else{
   art+=at(353,33,.93,p(accent,'M-26 0a26 26 0 0 1 52 0q0 15 -20 35H-6Q-26 15 -26 0Z')+p(night?near:paper,'M-7 0Q-7 -25 0 -26Q7 -25 7 0L2 35H-2Z')+p(front,'M-6 39H6L4 47H-4Z'))
   for(let j=0;j<46;j++){const x=j*43%438,y=117+(j*17%41);art+=line(near,'M'+x+' '+y+'v15')+circle(x,y,2+j%3,j%3?sun:paper)}
  }
 }
 const mask=hero?'<defs><linearGradient id="mist"><stop stop-color="white" stop-opacity="0"/><stop offset=".31" stop-color="white"/><stop offset=".93" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient><mask id="haze"><rect width="440" height="160" fill="url(#mist)"/></mask></defs>':''
 return '<svg '+(hero?'id="land"':'class="scene"')+' viewBox="0 0 440 160" aria-hidden="true">'+mask+'<g '+(hero?'mask="url(#haze)"':'')+'>'+art+'</g></svg>'
}

const loveNames=[
 ['Love Letters','fff4ee 602335 ae254c ffbd99 ffd9ce f299a9 d74f6e 8c2344'],
 ['Honey Bears','fff5df 542e24 914223 ffb95e f6d5a4 e8a768 b7663f 653225'],
 ['Swan Serenade','fbf2ff 482650 833d91 ffb0ce e3cbf4 c5a4db 946db5 574079'],
 ['Head in the Clouds','edf8ff 233758 ac315b ffa09a c6e5fa 96c9eb e46790 953856'],
 ['Paris at Dusk','31182f ffe8ef ffa3b9 ffc37d 9c4968 783555 521f43 1b0e23'],
 ['Written in the Stars','101c3b eef2ff b7c7ff ffe7ac 5363a7 394883 202c5e 090f25'],
 ['Midnight Roses','1d1c25 ffecee ff8daa ffbb96 c74d70 872843 3b6955 264138'],
 ['Lantern Wishes','281c35 fff0db ffba7d ffe4a2 d95d56 803f61 4c2a58 160f2a'],
 ['Strawberry Kisses','fff1f1 5a2335 b02349 ffb174 ffd1d5 ee6f86 679465 872338'],
 ['Tulips for Two','fff8e9 53273b 9e315e ffb74d f5c8ae ef7792 649775 325650'],
 ['Butterfly Crush','f4efff 402650 783996 f9bd71 e1cff9 b490ee dc689a 552d78'],
 ['Sweetheart Café','fff5e8 4c3029 92472e eca64e f6dcc1 d59675 ae6950 6d3930'],
 ['Cherry Sweethearts','fff3f7 631e37 a51e4e ff9a81 f6c0c8 d94369 529277 6b1c40'],
 ['Sea of Love','e7fbfa 143f51 146572 ffa885 98e5e4 55c3bf 328eae 175272'],
 ['Tied with a Bow','fff0f8 612547 a6306d ffbd83 f5c8e4 e773a9 cf4880 812655'],
 ['Honeycomb Hearts','fff8d9 4d321c 854511 ffb53a f3d78d eaa641 9cae73 653c29'],
 ['Moonlit Promises','141a39 fff2df ffc792 ffe2a7 66579e 484b88 363067 15142b'],
 ['Dancing Fireflies','0c292a e2fff5 95ecc3 ffe481 447f77 31705e 205149 071e24'],
 ['Velvet Vinyl','2b162a ffe8ec ff9bab ffc387 904575 ba5370 632a50 180f25'],
 ['Keys to My Heart','271e33 fcf0ff ebc0ff ffd086 a475af 815895 523a6b 191126'],
 ['Candlelit Wishes','321a1a fff1df ffba8a ffe59d b65a40 994538 78302d 210e1a'],
 ['Cosmic Crush','181334 f4eaff d2afff ffbdcb 8757ca 644cbb 473683 110f29'],
 ['Snowfall Cuddles','102639 e6f6ff 97dafe ffaaaa 699ed3 45779d 284c72 08182b']
]
loveNames.forEach(([name,colors],n)=>{
 const [paper,ink,accent,sun,far,mid,near,front]=colors.split(' ').map(c=>'#'+c)
 schemes.push({name,paper,ink,accent,sun,far,mid,near,front,i:20+n,night:(n>3&&n<8)||n>=16,id:String(n+21)})
})
function romance(t,hero=false,tile=false){
 const {i,ink,paper,accent,sun,far,mid,near,front,night}=t
 const group=(x,y,s,d,angle=0)=>'<g transform="translate('+x+' '+y+') rotate('+angle+') scale('+s+')">'+d+'</g>'
 const path=(c,d)=>'<path fill="'+c+'" d="'+d+'"/>'
 const oval=(x,y,w,h,c)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+w+'" ry="'+h+'" fill="'+c+'"/>'
 const dot=(x,y,r,c)=>oval(x,y,r,r,c)
 const stroke=(c,w,d)=>'<path stroke="'+c+'" stroke-width="'+w+'" d="'+d+'" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
 const heart=(x,y,s,c,a=0)=>group(x,y,s,path(c,'M0 10C-23 -5 -7 -16 0 -7C7 -16 23 -5 0 10Z'),a)
 const glint=(x,y,s,c)=>group(x,y,s,path(c,'M0 -11Q1 -1 8 0Q1 1 0 11Q-1 1 -8 0Q-1 -1 0 -11'))
 const letter=(x,y,s,a)=>group(x,y,s,path(mid,'M-40 -23h80v50h-80Z')+path(far,'M-40 -23L0 5 40 -23Z')+path(near,'M-40 27L0 -1 40 27Z')+heart(0,3,.75,front),a)
 const rose=(x,y,s,a)=>group(x,y,s,path(front,'M-4 6Q-43 7 -49 -20Q-15 -20 -4 6M7 8Q50 -13 53 7Q32 22 7 8')+path(near,'M-12 6Q-36 17 -33 38Q0 34 -12 6M3 -8Q23 -15 21 -43Q-2 -37 3 -8')+dot(0,0,24,mid)+path(far,'M-24 -5Q-15 -28 7 -23Q-15 -20 -14 -2Q-7 14 14 16Q-19 27 -24 -5M-7 -15Q19 -30 23 -6Q24 9 12 12Q24 -7 -7 -15')+path(accent,'M-10 -9Q3 -18 10 -5Q2 -13 -8 -4Q-9 3 11 9Q-12 10 -10 -9')+path(far,'M-4 -2Q0 -9 9 -3Q3 -3 4 2Z'),a)
 const lantern=(x,y,s,a)=>group(x,y,s,path(far,'M-11 13L-16 -11Q0 -18 16 -11L11 13Z')+path('#ff9651','M-9 13L-9 -10Q0 -14 9 -10L9 13Z')+oval(0,13,11,3,mid)+path(sun,'M0 14Q-7 7 1 -1Q0 4 4 7Q6 12 0 14')+heart(0,-4,.35,sun),a)
 const balloon=(x,y,s,c,a)=>group(x,y,s,stroke(front,.65,'M0 10Q4 18 1 23T3 32')+heart(0,0,1,c)+stroke('#fff5ed',1.3,'M-8 -4q0 -3 3 -3')+path(c,'M0 9l-2 3h4Z'),a)
 const cloud=(x,y,s,c)=>group(x,y,s,path(c,'M-61 10Q-67 -16 -34 -13C-29 -49 22 -48 28 -16Q57 -21 65 10Z'))
 const bear=(x,y,s,c,a)=>group(x,y,s,
 oval(0,37,35,39,c)+oval(0,45,22,24,'#ffdfb8')+
 [-1,1].map(k=>dot(k*27,-24,14,c)+dot(k*27,-24,8,'#efab94')+oval(k*26,65,17,15,c)+oval(k*26,66,11,9,'#ffd4ac')).join('')+
 oval(0,0,39,34,c)+oval(0,10,17,13,'#fff0d2')+
 [-1,1].map(k=>dot(k*13,-3,3,front)+dot(k*13-1,-4,1,'#fff')+oval(k*24,8,6,3.5,'#f79a8d')).join('')+
 oval(0,5,5,3.6,front)+stroke(front,1.8,'M0 7v6q-4 5 -8 0M0 13q4 5 8 0'),a)
 const cat=(x,y,s,c,flip)=>group(x,y,s,'<g transform="scale('+flip+' 1)">'+path(c,'M-17 0Q-28 -9 -12 -37Q-24 -42 -16 -69L-7 -59Q0 -62 8 -59L17 -69Q25 -42 12 -37Q26 -11 17 0Z')+stroke(c,7,'M-8 -4Q-25 7 -36 -3T-57 -3')+stroke(near,3,'M-12 -36Q0 -33 12 -36')+'</g>')
 const swan=(x,y,s,flip)=>group(x,y,s,'<g transform="scale('+flip+' 1)">'+path('#fffefa','M-83 0Q-55 -12 -30 -4Q-41 -29 -22 -50Q-7 -61 -3 -48Q-26 -47 -23 -25Q-21 -9 -6 4Q-33 25 -83 0Z')+path(far,'M-74 -9Q-41 -8 -23 6Q-57 19 -74 -9Z')+path('#fff','M-69 -6Q-41 -5 -27 5Q-57 11 -69 -6Z')+path('#ef8956','M-8 -49L0 -44 -9 -44Z')+dot(-12,-50,1.7,front)+'</g>')
 // A shared illustration for the large scene and its miniature wallpaper.
 function keepsake(){
  const ring=(x,y,r,c,w=4)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="none" stroke="'+c+'" stroke-width="'+w+'"/>'
  const pair=fn=>[-1,1].map(k=>'<g transform="scale('+k+' 1)">'+fn(k)+'</g>').join('')
  switch(i){
   case 28:return path(mid,'M0 36Q-45 -5 -22 -20Q-8 -27 0 -17Q21 -33 28 -12Q32 4 0 36')+path(near,'M0 -18Q-8 -38 -19 -33L-10 -22 -30 -20 -9 -15 -15 -4 0 -11 13 -5 9 -15 29 -23 9 -23 14 -34Z')+[-13,0,13,-7,7,0].map((x,j)=>oval(x,Math.floor(j/3)*10+(j===5?9:-3),1.6,3,'#fff4c1')).join('')
   case 29:return stroke(front,4,'M0 38V0')+path(near,'M0 37Q-26 29 -24 8Q-7 10 0 37M1 31Q4 5 27 4Q21 24 1 31')+path(accent,'M0 -35Q28 -5 0 5Q-26 -5 0 -35')+path(mid,'M-23 -29Q-4 -21 0 -9Q6 -22 24 -29Q26 6 0 6Q-28 7 -23 -29')
   case 30:return pair(()=>path(mid,'M0 1C41 -71 58 -4 21 3C48 20 19 47 0 8Z')+oval(23,-12,7,10,far)+dot(17,14,6,near)+stroke(front,2,'M0 -7Q2 -20 12 -23'))+oval(0,1,3,14,front)
   case 31:return stroke(front,5,'M17 -6C45 -11 43 13 20 14')+oval(0,26,35,4,mid)+path(near,'M-25 -10H25Q25 26 0 26Q-25 26 -25 -10')+oval(0,-10,25,6,far)+oval(0,-10,21,4,front)+heart(0,7,.85,paper)+stroke(mid,3,'M-8 -20q7 -6 0 -13M5 -20q7 -6 0 -13')
   case 32:return stroke(near,3,'M-16 10Q5 -8 3 -30Q15 -21 18 6')+path(near,'M4 -27Q-4 -38 -28 -27Q-18 -12 4 -27')+pair(k=>dot(16,k*4+11,16,k>0?accent:mid)+oval(12,k*4+4,4,3,paper))
   case 33:return path('#ff9881','M0 29Q-50 0 -26 -15Q-23 -29 -12 -25Q0 -39 12 -25Q24 -29 26 -15Q50 0 0 29')+pair(()=>stroke('#ffe4ce',2,'M0 24L12 -23M0 24L26 -14'))+dot(0,19,9,'#fffefa')+dot(3,21,4,far)
   case 34:return pair(()=>path(near,'M0 2L10 36 20 25 32 28 9 -4Z')+path(mid,'M0 0Q40 -43 36 -3Q36 27 0 0')+path(accent,'M3 0Q29 -10 25 0Q21 5 3 0'))+heart(0,0,1,front)
   case 35:return pair(()=>oval(11,-15,11,15,'#fff'))+oval(0,3,29,19,front)+stroke(sun,8,'M-14 -9V15M1 -12V18')+dot(18,-1,3,'#fff')+heart(0,-30,.62,'#c74647')
   case 36:return ring(-11,5,20,sun,5)+ring(12,5,20,accent,5)+path('#fff','M0 -24L8 -34H19L26 -24 13 -12Z')+path(far,'M7 -24H20L13 -12Z')+glint(29,-23,.95,sun)
   case 37:return pair(()=>oval(12,-9,11,17,accent)+oval(16,4,13,7,far)+stroke(sun,2,'M0 -8L8 -27'))+dot(0,-7,8,front)+dot(0,12,14,sun)+heart(0,12,.66,mid)
   case 38:return dot(0,0,35,front)+[19,24,30].map(r=>ring(0,0,r,far,1)).join('')+dot(0,0,15,accent)+heart(0,0,.9,front)+stroke(sun,3,'M21 -29L32 -14 17 1')
   case 39:return group(0,0,1,stroke(sun,6,'M0 0V35M0 30H12M0 20H8M0 1C-34 -21 -8 -37 0 -22C8 -37 34 -21 0 1'),38)
   case 40:return path(accent,'M-14 -4H14V32H-14Z')+oval(0,-4,14,4,sun)+path(sun,'M0 -7Q-17 -12 3 -37Q1 -25 7 -20Q13 -8 0 -7')+heart(0,13,.74,near)
   case 41:return dot(0,0,26,far)+group(0,0,1,stroke(sun,4,'M-24 -6C-65 -4 -30 14 2 9S68 -7 24 -7'),-23)+heart(0,-5,.95,sun)+glint(30,-26,.75,accent)
   case 42:return Array.from({length:6},(_,n)=>group(0,0,1,stroke(accent,3,'M0 0V-35M-9 -29L0 -20 9 -29'),n*60)).join('')+heart(0,1,1.15,sun)
  }
 }
 const charm=i>=28?keepsake():''
 const motif=charm?group(22,22,.44,charm,-12):[()=>letter(21,17,.31,-13),()=>heart(18,17,.75,accent,-8),()=>glint(18,15,1,accent)+heart(33,27,.5,near,16),()=>cloud(26,22,.37,near),()=>heart(18,18,.7,sun,-12),()=>glint(18,16,1,sun)+dot(33,29,2,accent),()=>rose(20,22,.43,19),()=>lantern(22,21,.66,8)][i-20]()
 if(tile){
  const pattern=group(0,0,1,motif)+group(72,61,1,motif)+heart(104,22,.37,accent,18)+glint(32,83,.52,night?sun:accent)
  return 'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="152" height="124" viewBox="0 0 152 124">'+pattern+'</svg>')+'")'
 }
 let art=''
 if(night)for(let n=0;n<41;n++)art+=n%8?dot(16+n*53%430,5+n*n*7%122,.7+n%3*.45,sun):glint(20+n*39%403,12+n*n*9%87,.7,sun)
 const hills=path(mid,'M0 111Q76 65 185 110T440 85V160H0Z')+path(near,'M0 122Q110 151 230 115T440 125V160H0Z')+path(front,'M0 130Q99 110 187 140T440 116V160H0Z')
 if(i===20){
  art=path(far,'M0 128Q82 83 185 135T440 97V160H0Z')+letter(104,107,.9,-16)+letter(357,92,1.05,19)
  art+=group(238,95,1.2,path(near,'M-63 -19L0 -64 63 -19V46H-63Z')+path('#fffdf5','M-49 -50h98v86h-98Z')+heart(0,-34,.73,accent)+stroke(mid,2,'M-32 -20h64M-32 -13h49M-32 -6h56')+path(mid,'M-63 -19L0 11 63 -19V46H-63Z')+path('#f7b1b5','M-63 46L0 1 63 46Z')+dot(0,9,11,front)+heart(0,9,.55,paper),-6)
  art+=heart(153,44,1.15,accent,-23)+heart(334,22,.8,near,15)+heart(83,62,.6,mid,8)+glint(128,17,.8,near)+glint(386,37,.8,near)
 }
 if(i===21){
  art=path(far,'M0 112Q110 80 222 117T440 104V160H0Z')
  for(let n=0;n<20;n++)art+=path('#edb880','M'+(n*24)+' 136h12v24h-12Z')
  art+=path('#e49b68','M0 148H440V160H0Z')+bear(199,71,1.12,mid,-9)+bear(289,70,1.13,'#d58a55',9)+heart(245,114,3.15,'#ce4946')+oval(213,104,11,15,mid)+oval(277,104,11,15,'#d58a55')
  art+=heart(244,24,1.1,'#d74844',4)+heart(119,59,1.2,'#e47563',-15)+heart(359,86,1.25,'#d74844',10)+glint(328,23,.85,near)+glint(141,95,.65,near)
 }
 if(i===22){
  art=dot(253,63,56,sun)+path(far,'M0 82Q92 34 183 83T440 54V160H0Z')+path(mid,'M0 94Q70 63 160 93T440 77V160H0Z')+path(near,'M0 106H440V160H0Z')
  for(let j=0;j<19;j++)art+=stroke(j%3?far:sun,2,'M'+(j*93%417)+' '+(112+j*17%46)+'h'+(15+j%4*7))
  art+=swan(253,108,1.13,1)+swan(253,108,1.13,-1)+heart(253,28,.9,accent)+glint(120,40,1,near)+glint(364,68,.85,paper)
  for(const x of [24,40,76,386,423])art+=group(x,158,.75,stroke(front,4,'M0 4V-49M0 1Q1 -22 14 -28M0 0Q-2 -23 -16 -37')+oval(0,-50,4,14,accent),x%2?15:-12)
 }
 if(i===23){
  art=cloud(95,95,1.5,far)+cloud(398,77,1.45,far)+path(far,'M0 101H440V160H0Z')+cloud(38,152,1.8,mid)+cloud(285,155,1.6,mid)+cloud(422,137,1.75,mid)
  art+=balloon(144,57,1.75,mid,-14)+balloon(337,61,2.6,sun,11)+balloon(235,46,3.6,near,-8)+balloon(401,36,1.2,accent,16)+cloud(151,148,1.27,'#fff')+cloud(360,149,1.1,'#fff')+cloud(24,154,1.4,'#fff')+glint(95,37,1,accent)+glint(303,19,.7,near)
 }
 if(i===24){
  art+=dot(287,75,48,sun)+hills
  for(let n=0;n<18;n++){
   let h=16+(n*47)%42
   art+=path(front,'M'+(n*26)+' 160v-'+h+'l13 -9 13 9v'+h+'Z')+path(sun,'M'+(n*26+7)+' '+(168-h)+'h4v6h-4Zm9 0h4v6h-4Z')
  }
  art+=group(239,144,1.15,path(front,'M-48 0Q-10 -34 -2 -104H2Q10 -34 48 0H26Q0 -41 -26 0ZM-31 -29H31V-25H-31ZM-16 -64H16V-60H-16Z')+path(far,'M-8 -33L0 -60 8 -33Z')+stroke(front,3,'M0 -98V-114'))
  art+=heart(163,54,1.3,accent,-15)+heart(183,29,.7,sun,10)+heart(336,36,.8,accent,7)
 }
 if(i===25){
  art+=dot(272,67,57,sun)+hills
  art+=path(front,'M120 157L251 107 414 156V160H120Z')+cat(248,124,1.14,front,1)+cat(285,124,.91,front,-1)+heart(275,35,1.1,'#ed7b8b',8)+stroke(ink,1,'M69 61L121 39 154 67 183 32')
  for(const [x,y] of [[69,61],[121,39],[154,67],[183,32]])art+=glint(x,y,.83,ink)
 }
 if(i===26){
  art+=dot(265,54,38,sun)+dot(252,44,34,paper)+path(front,'M0 117Q99 51 220 114T440 72V160H0Z')
  for(const [x,y,s,a] of [[22,113,1.5,25],[99,97,1.4,60],[163,130,1.9,10],[240,151,1.24,44],[296,139,1.6,-10],[389,70,1.46,8],[410,141,2.2,48],[352,129,1.3,16]])art+=rose(x,y,s,a)
  art+=heart(201,36,.8,accent,-20)+heart(324,71,.7,sun,11)
 }
 if(charm){
  const light=night?sun:accent
  art+=night?dot(277,78,66,front):cloud(152,89,1.4,far)+cloud(365,106,1.6,far)
  art+=hills
  art+=group(207,88,1.26,charm,-15)+group(319,87,1.37,charm,15)
  art+=heart(263,39,1.44,light)+heart(139,76,.78,light,-15)+heart(387,64,.9,light,16)
  art+=glint(170,28,.9,light)+glint(354,28,1.17,light)+glint(270,107,.7,light)
 }
 if(i===27){
  art+=hills
  for(let j=0;j<20;j++)art+=lantern(15+j*71%408,9+j*j*17%101,.22+(j%4)*.1,8-j)
  art+=lantern(171,83,1.27,-11)+lantern(281,52,2.65,7)+lantern(376,85,1.78,-10)+heart(211,27,.84,sun,-14)
 }
 const mask=hero?'<defs><linearGradient id="mist"><stop stop-color="white" stop-opacity="0"/><stop offset=".32" stop-color="white"/><stop offset=".94" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient><mask id="haze"><rect width="440" height="160" fill="url(#mist)"/></mask></defs>':''
 return '<svg '+(hero?'id="land"':'class="scene"')+' viewBox="0 0 440 160" aria-hidden="true">'+mask+'<g '+(hero?'mask="url(#haze)"':'')+'>'+art+'</g></svg>'
}

// Theme IDs, including leading zeroes, are stable across app releases.
const picker=document.getElementById('themeDialog')
const root=document.documentElement
const get=id=>document.getElementById(id)
const find=id=>schemes.find(t=>t.id===id)
const valid=id=>!!find(id)
const current=()=>find(meta.people[me()].theme)||schemes[dark?10:0]
const art=(t,hero)=>t.i>=20?romance(t,hero):scene(t,hero)
let draft=null,filter='All',saving=false,displayed=null,origin=null

function paint(element,t){
 element.style.cssText=vars(t)
 if(t.i>=20)element.style.setProperty('--wall',romance(t,false,true))
}
function refresh(){
 const theme=draft||current()
 if(theme===displayed)return
 displayed=theme
 root.dataset.theme=theme.id
 root.classList.toggle('romantic',theme.i>=20)
 root.classList.toggle('dark',theme.night)
 paint(root,theme)
 document.querySelector('meta[name="theme-color"]').content=theme.paper
 get('land').outerHTML=art(theme,true)
}
function preference(){
 const b=get('themePreference')
 if(!b)return
 const t=current()
 b.innerHTML='<span><b>'+tr('Theme')+'</b><small>'+t.id+' · '+t.name+'</small></span>'+art(t,false)+'<span class="changeLabel">'+tr('Change theme')+' ›</span>'
 b.onclick=()=>show(false)
}
function createCards(){
 if(get('themeCards').childElementCount)return
 for(const t of schemes){
  const b=document.createElement('button')
  b.type='button'
  b.className='themeCard'
  b.dataset.themeId=t.id
  b.setAttribute('aria-label',t.id+' '+t.name)
  paint(b,t)
  b.innerHTML='<span class="themeName"><small>'+t.id+'</small><strong>'+t.name+'</strong></span>'+
   art(t,false)+'<span class="swatches" aria-hidden="true"><i></i><i></i><i></i><i></i><span>＋ '+tr('Add')+'</span></span>'
  const colors=[t.ink,t.accent,t.sun,t.near]
  b.querySelectorAll('i').forEach((dot,i)=>dot.style.backgroundColor=colors[i])
  b.onclick=()=>select(t)
  get('themeCards').append(b)
 }
}
function included(t){
 if(filter==='Romantic')return t.i>=20
 return filter==='All'||t.night===(filter==='Dark')
}
function select(t){
 draft=t
 refresh()
 get('themeSelection').textContent=t.id+' · '+t.name
 for(const b of get('themeCards').children)b.setAttribute('aria-pressed',String(b.dataset.themeId===t.id))
 get('themeFeedback').hidden=true
}
function setFilter(name){
 filter=name
 for(const b of get('themeFilters').children)b.setAttribute('aria-pressed',String(b.dataset.group===filter))
 for(const b of get('themeCards').children)b.hidden=!included(find(b.dataset.themeId))
 get('themeBody').scrollTop=0
}
function scrollToChoice(){
 const button=picker.querySelector('.themeCard[aria-pressed="true"]')
 if(button&&!button.hidden)button.scrollIntoView({block:'nearest'})
}
function step(by){
 const visible=schemes.filter(included)
 let pos=visible.indexOf(draft)
 if(pos<0)pos=by>0?-1:0
 select(visible[(pos+by+visible.length)%visible.length])
 if(!picker.classList.contains('trying'))scrollToChoice()
}
function preview(on){
 picker.classList.toggle('trying',on)
 root.classList.toggle('previewTheme',on)
 get('themeBody').hidden=on
 get('tryTheme').textContent=tr(on?'Back to themes':'Preview')
 if(!on&&picker.open)scrollToChoice()
}
function feedback(text){
 get('themeFeedback').textContent=text
 get('themeFeedback').hidden=false
}
function show(first){
 if(picker.open)return
 createCards()
 const heading=tr(first?'Choose your theme':'Change theme')
 get('themeTitle').textContent=heading
 get('themePartner').textContent='♥  '+who(me())
 get('themeFilters').replaceChildren()
 get('themeFilters').setAttribute('aria-label',tr('Theme filters'))
 for(const [group,symbol] of [['All',''],['Light','☀ '],['Dark','☾ '],['Romantic','♥ ']]){
  const b=document.createElement('button')
  b.dataset.group=group
  b.textContent=symbol+tr(group)+(group==='All'?' '+schemes.length:'')
  b.onclick=()=>setFilter(group)
  get('themeFilters').append(b)
 }
 for(const el of get('themeCards').querySelectorAll('.swatches span'))el.textContent='＋ '+tr('Add')
 get('prevTheme').setAttribute('aria-label',tr('Previous theme'))
 get('nextTheme').setAttribute('aria-label',tr('Next theme'))
 get('dismissTheme').setAttribute('aria-label',tr('Close'))
 get('applyTheme').textContent=tr('Use theme')
 origin={session:remote,user:me()}
 setFilter('All')
 select(current())
 preview(false)
 picker.showModal()
 scrollToChoice()
}
function dismiss(){
 if(!picker.open)return
 picker.close()
 draft=null
 origin=null
 preview(false)
 refresh()
 preference()
}
function welcome(){
 if(remote&&!remote.themePrompted&&!valid(meta.people[me()].theme)){
  remote.themePrompted=true
  show(true)
 }
}
function disable(value){
 saving=value
 for(const b of picker.querySelectorAll('button'))b.disabled=value
 get('applyTheme').textContent=tr(value?'Saving…':'Use theme')
}
get('applyTheme').onclick=async()=>{
 if(saving||busy||!draft||!origin||origin.session!==remote||origin.user!==me())return
 const {id}=draft
 const n=me()
 if(meta.people[n].theme===id)return dismiss()
 // This single-field patch can be applied to a fresh snapshot without
 // reverting an adventure edit or a simultaneous choice by the other partner.
 const update=(rows,details)=>{details.people[n].theme=id;return rows}
 update.themeOnly=true
 disable(true)
 const source=origin
 let complete=false
 try{
  await save(update,()=>{
   complete=true
   if(origin!==source)return
   meta.people[n].theme=id
   dismiss()
   notify(tr('Theme saved'))
  })
  if(!complete&&origin===source&&get('themeFeedback').hidden)feedback(tr('Save failed. Try again.'))
 }finally{disable(false)}
}
get('tryTheme').onclick=()=>preview(!picker.classList.contains('trying'))
get('prevTheme').onclick=()=>step(-1)
get('nextTheme').onclick=()=>step(1)
get('dismissTheme').onclick=dismiss
picker.oncancel=e=>{e.preventDefault();if(!saving)dismiss()}
picker.onkeydown=e=>{
 if(!saving&&['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault()
  step((e.key==='ArrowRight'?1:-1)*(persian?-1:1))
 }
}
return {launchTheme:(el,id)=>paint(el,find(id)||schemes[0]),refresh,welcome,preference,dismiss,valid,feedback,get open(){return picker.open}}
})()
