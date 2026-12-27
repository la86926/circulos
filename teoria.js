/* Círculos Music · teoría: las 24 tonalidades, sus acordes y los nombres de las notas */
window.Teoria=(()=>{
'use strict';
/* ───────── Teoría ───────── */
const KEYSETS={
  major:[['C','C D E F G A B'],['G','G A B C D E F#'],['D','D E F# G A B C#'],['A','A B C# D E F# G#'],['E','E F# G# A B C# D#'],['B','B C# D# E F# G# A#'],['F#','F# G# A# B C# D# E#'],['Db','Db Eb F Gb Ab Bb C'],['Ab','Ab Bb C Db Eb F G'],['Eb','Eb F G Ab Bb C D'],['Bb','Bb C D Eb F G A'],['F','F G A Bb C D E']],
  minor:[['C','C D Eb F G Ab Bb'],['G','G A Bb C D Eb F'],['D','D E F G A Bb C'],['A','A B C D E F G'],['E','E F# G A B C D'],['B','B C# D E F# G A'],['F#','F# G# A B C# D E'],['C#','C# D# E F# G# A B'],['G#','G# A# B C# D# E F#'],['Eb','Eb F Gb Ab Bb Cb Db'],['Bb','Bb C Db Eb F Gb Ab'],['F','F G Ab Bb C Db Eb']]
};
for(const m in KEYSETS)KEYSETS[m]=KEYSETS[m].map(([tonic,scale])=>({tonic,scale:scale.split(' ')}));
const MODES={
  major:{qualities:['major','minor','minor','major','major','minor','diminished'],degrees:['I','ii','iii','IV','V','vi','vii°'],functions:['Tónica','Supertónica','Mediante','Subdominante','Dominante','Superdominante','Sensible'],label:'mayor'},
  minor:{qualities:['minor','diminished','major','minor','minor','major','major'],degrees:['i','ii°','III','iv','v','VI','VII'],functions:['Tónica','Supertónica','Mediante','Subdominante','Dominante menor','Submediante','Subtónica'],label:'menor'}
};
const PROGS={
  major:[{n:'Pop',d:[0,4,5,3]},{n:'Clásica',d:[0,3,4,0]},{n:'Años 50',d:[0,5,3,4]},{n:'Jazz',d:[1,4,0]},{n:'Balada',d:[5,3,0,4]},{n:'Canon',d:[0,4,5,2,3,0,3,4]}],
  minor:[{n:'Clásica',d:[0,3,4,0]},{n:'Épica',d:[0,5,2,6]},{n:'Rock',d:[0,6,5,6]},{n:'Folk',d:[0,3,6,2]},{n:'Bolero',d:[0,3,1,4]}]
};
const PC={C:0,'B#':0,'C#':1,Db:1,D:2,'D#':3,Eb:3,E:4,Fb:4,'E#':5,F:5,'F#':6,Gb:6,G:7,'G#':8,Ab:8,A:9,'A#':10,Bb:10,B:11,Cb:11};
const LATIN={C:'DO',D:'RE',E:'MI',F:'FA',G:'SOL',A:'LA',B:'SI'};
const INTERVALS={major:[0,4,7],minor:[0,3,7],diminished:[0,3,6]};
const QUALITY={major:'mayor',minor:'menor',diminished:'disminuido'};
return{KEYSETS,MODES,PROGS,PC,LATIN,INTERVALS,QUALITY};
})();
