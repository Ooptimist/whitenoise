'use strict';

const filmPicture=makeCanvas(120,60);
const filmReelDuration=24;
const filmClips=[
  {name:'海岸暮色',paint:paintMovieCoast},
  {name:'金色原野',paint:paintMovieTrain},
  {name:'极光冰湖',paint:paintMovieAurora},
  {name:'雪夜木屋',paint:paintMovieCabin},
];

function nextProjectionFilm(environment) {
  environment.filmIndex=(environment.filmIndex+1)%filmClips.length;
  environment.filmAge=0;
}

function movieSky(g,bands) {
  let y=0;
  for(const [bottom,tone] of bands){
    rect(g,0,y,120,bottom-y,tone);y=bottom;
  }
}

function movieRidge(g,points,color,bottom=60) {
  bambooPolygon(g,[...points,[120,bottom],[0,bottom]],color);
}

function movieCloud(g,x,y,w,color) {
  farmOval(g,x,y,w,2,color);
  farmOval(g,x-2,y-2,w*.61,2,color);
  rect(g,x-w+2,y+1,w*2-4,1,color);
}

function paintMovieCoast(g,t) {
  const c=PAL;
  movieSky(g,[[8,c.movieDusk],[19,c.movieRose],[27,c.movieSand],[60,c.movieLake]]);
  pixCircle(g,88,20,9,c.movieCloud);
  for(const [i,x] of [5,38,105].entries())movieCloud(g,(x+t*(.45+i*.15)+14)%148-14,9+i*4,10+i*2,c.movieRose);
  movieRidge(g,[[0,23],[10,21],[22,22],[34,26],[46,27],[52,30],[120,30]],c.movieHaze,35);
  bambooPolygon(g,[[0,22],[10,24],[15,29],[28,29],[36,32],[45,32],[53,36],[36,39],[20,47],[0,52]],c.moviePine);
  for(let i=0;i<20;i++){
    const y=32+i%6*4,x=(i*79+t*(1.7+i%3))%128-7;
    rect(g,x,y,5+i%4*3,1,i%4?c.movieFoam:c.movieSand);
  }
  bambooPolygon(g,[[68,60],[76,54],[90,50],[97,43],[110,44],[120,41],[120,60]],c.moviePine);
  bambooPolygon(g,[[77,60],[91,54],[104,54],[120,49],[120,60]],c.filmBox);
  bambooPolygon(g,[[97,47],[108,47],[107,24],[99,24]],c.movieCloud);
  rect(g,98,30,10,4,c.movieRust);rect(g,97,41,11,4,c.movieRust);
  rect(g,100,18,7,6,c.movieNight);rect(g,101,19,5,3,c.movieSand);
  bambooPolygon(g,[[99,18],[104,15],[108,18]],c.movieRust);
  const aim=Math.sin(t*.72),x=66+aim*18;
  bambooPolygon(g,[[101,20],[x,26-aim*4],[x-3,29-aim*4]],c.movieSand);
  for(let i=0;i<3;i++) {
    const xx=(t*5+i*10)%82+11,yy=17+i*2;
    townPixelLine(g,xx-2,yy+1,xx,yy,c.moviePine);px(g,xx+1,yy+1,c.moviePine);
  }
}

function paintMovieTrain(g,t) {
  const c=PAL;
  movieSky(g,[[14,c.movieNoon],[27,c.movieFoam],[60,c.movieGrass]]);
  for(const [i,x] of [16,52,102].entries())movieCloud(g,(x+t*.53+12)%148-12,6+i*4,10+i*2,c.movieCloud);
  movieRidge(g,[[0,22],[12,20],[28,23],[40,19],[52,17],[66,23],[82,20],[95,22],[111,18],[120,21]],c.movieHaze,36);
  movieRidge(g,[[0,31],[20,27],[36,27],[57,31],[77,25],[92,25],[120,30]],c.movieGrass,48);
  movieRidge(g,[[0,42],[24,38],[40,40],[70,39],[92,35],[120,38]],c.movieField);
  rect(g,0,46,120,3,c.moviePine);rect(g,0,47,120,1,c.movieSand);
  for(let i=0;i<45;i++){
    const x=i*17%120,y=50+(i*7)%10;
    rect(g,x,y,1+i%4,1,i%3?c.movieOchre:c.movieGrass);
    if(i%5===0)px(g,x+1,y-1,c.movieSand);
  }
  const x=Math.round((t*11+63)%198-47);
  rect(g,x,40,27,5,c.movieRust);rect(g,x+5,36,12,9,c.movieRust);
  rect(g,x+18,40,8,4,c.movieNight);rect(g,x+24,37,2,5,c.moviePine);
  rect(g,x+8,37,6,3,c.movieCloud);
  for(let i=1;i<3;i++){
    const a=x-i*18;
    rect(g,a,39,16,6,c.movieRust);rect(g,a,38,16,1,c.moviePine);
    for(const off of [2,7,12])rect(g,a+off,40,2,2,c.movieSand);
    pixCircle(g,a+3,46,1,c.movieNight);pixCircle(g,a+12,46,1,c.movieNight);
  }
  for(const a of [x+3,x+10,x+20])pixCircle(g,a,45,2,c.movieNight);
  for(let i=0;i<4;i++) {
    const drift=(t*.93+i*.25)%1;
    farmOval(g,x+25-drift*18,36-drift*13,1+drift*4,1+drift*2,i%2?c.movieCloud:c.movieSand);
  }
}

function paintMovieAurora(g,t) {
  const c=PAL;
  movieSky(g,[[18,c.movieNight],[32,c.movieHaze],[60,c.movieLake]]);
  for(let i=0;i<24;i++)if(Math.sin(i*8+t*.78)>-.32)px(g,i*59%120,3+i*7%25,c.movieSnow);
  pixCircle(g,94,10,5,c.movieSnow);pixCircle(g,96,8,5,c.movieNight);
  for(let x=0;x<120;x++) {
    const y=13+Math.sin(x*.079+t*.32)*4+Math.sin(x*.032+t*.28)*4;
    rect(g,x,y,1,6+Math.round(Math.sin(x*.22+t)*3),c.moviePine);
    if(x%5<4)rect(g,x,y+1,1,2,c.movieGlow);
    if(x%7<4)px(g,x,y+3,c.movieFoam);
  }
  movieRidge(g,[[0,37],[15,29],[22,33],[30,25],[46,35],[57,32],[72,26],[85,34],[96,31],[120,36]],c.movieNight,44);
  movieRidge(g,[[0,39],[20,37],[33,39],[55,37],[74,40],[96,38],[120,37]],c.moviePine,44);
  for(let i=0;i<30;i++){
    const x=(i*17+t*.75)%128-5,y=45+i*13%13,w=2+i%6;
    rect(g,x,y,w,1,i%4?c.movieHaze:c.movieGlow);
  }
  movieRidge(g,[[0,53],[18,50],[36,54],[48,57],[73,59],[93,55],[120,51]],c.moviePine);
  for(const [x,y,h] of [[11,53,11],[19,53,7],[106,56,11],[114,54,15],[101,56,6]])
    sceneWoodlandFir(g,x,y,h,c.movieNight,c.movieHaze,c.moviePine,x%4);
}

function paintMovieCabin(g,t) {
  const c=PAL;
  movieSky(g,[[10,c.movieNight],[25,c.movieHaze],[60,c.movieNoon]]);
  pixCircle(g,34,12,6,c.movieSnow);
  movieRidge(g,[[0,34],[13,28],[29,32],[50,26],[61,30],[70,29],[86,20],[101,27],[120,30]],c.movieHaze);
  movieRidge(g,[[0,48],[15,47],[37,44],[55,45],[71,41],[92,45],[120,46]],c.movieSnow);
  for(const [x,y,h] of [[10,46,17],[23,46,15],[35,47,22],[45,46,12],[90,47,13],[108,47,17],[117,45,21]])
    sceneWoodlandFir(g,x,y,h,c.moviePine,c.movieNoon,c.movieHaze,x%4);
  rect(g,52,39,31,13,c.movieRust);
  bambooPolygon(g,[[47,40],[59,26],[76,26],[89,40]],c.movieNight);
  bambooPolygon(g,[[48,38],[59,26],[76,26],[87,37],[77,36],[65,31],[57,35]],c.movieSnow);
  rect(g,73,24,4,7,c.movieRust);rect(g,73,23,5,2,c.movieSnow);
  for(const x of [56,74]){rect(g,x,42,6,6,c.movieSand);rect(g,x+3,42,1,6,c.movieOchre);}
  rect(g,65,43,5,9,c.movieNight);
  bambooPolygon(g,[[65,51],[69,51],[92,60],[70,60]],c.movieNoon);
  for(let i=0;i<3;i++){
    const u=(t*.34+i*.33)%1;
    farmOval(g,75+8*u,23-u*14,1+u*3,1,c.movieNoon);
  }
  for(let i=0;i<28;i++) {
    const y=(i*7+t*(2.7+i%3))%61,x=(i*37+Math.sin(t*.5+i)*4+124)%120;
    px(g,x,y,i%4?c.movieSnow:c.movieCloud);
  }
}

function paintFilmPicture(t,index) {
  const g=filmPicture.g,c=PAL;
  filmClips[index].paint(g,t);
  const fest=activeSceneFestival('projection');
  if(fest!=='none')paintFestivalFilmPicture(g,fest,t);
  // A short shutter fade keeps the loop in the style of projected reels.
  const fade=smooth01(t/.64)*smooth01((filmReelDuration-t)/.64);
  if(fade<1){
    g.globalAlpha=(1-fade)*.78;
    rect(g,0,0,120,60,c.filmBlack);
    g.globalAlpha=1;
  }
  if(Math.floor(t*12)%31===0)rect(g,7+Math.floor(t*16)%106,3,1,45,c.filmSilver);
}

function paintFestivalFilmPicture(g,fest,t) {
  const [body,shadow,hi]=sceneFestivalColors[fest];
  if(fest==='halloween'){
    pixCircle(g,56,15,10,body);
    pixCircle(g,54,14,9,hi);
    for(const [i,x,y,size] of [[0,51,17,2],[1,27,23,1],[2,78,25,1]]){
      const flap=Math.round(Math.sin(t*8+i)*size);
      bambooPolygon(g,[[x-5*size,y-3*size+flap],[x-2*size,y-size],[x-size,y],[x,y-size],
        [x+size,y],[x+2*size,y-size],[x+5*size,y-3*size+flap],[x+4*size,y+size],
        [x+2*size,y+size],[x,y+2*size],[x-2*size,y+size],[x-4*size,y+size]],shadow);
    }
    return;
  }
  if(fest==='lantern'){
    for(const [i,x] of [32,54,78].entries()){
      const y=13+i%2*5;
      townPixelLine(g,x,0,x,y-4,shadow);
      farmOval(g,x,y,5,4,body);
      rect(g,x-1,y-3,3,7,hi);rect(g,x-2,y+4,5,1,shadow);
      rect(g,x,y+5,1,4,body);
    }
    return;
  }
  // The programme stamp is exposed on the reel and follows the screen perspective.
  bambooPolygon(g,[[82,39],[116,39],[112,55],[78,55]],shadow);
  townPixelLine(g,84,41,112,41,body);
  townPixelLine(g,82,53,110,53,body);
  sceneFestivalMark(g,97,46,fest,2,hi);
  px(g,84,47,hi);px(g,110,47,hi);
}
