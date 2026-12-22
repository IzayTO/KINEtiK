// Only labels and rules needed to configure a round. No geometry or simulation.
export const mapNames=Object.freeze({nodo09:'NODO 09',complejo09:'COMPLEJO 09',galaxy:'GALAXY'});
export const mapKey=id=>Object.hasOwn(mapNames,id)?id:'nodo09';
export const DIFFICULTY=Object.freeze({
 recruit:{reaction:.95,error:.09,tactics:.30,turn:1.9,mobility:.45},
 easy:{reaction:.68,error:.065,tactics:.5,turn:2.4,mobility:.65},
 normal:{reaction:.38,error:.037,tactics:.8,turn:3.6,mobility:1},
 hard:{reaction:.23,error:.023,tactics:1.1,turn:4.4,mobility:1.15},
 veteran:{reaction:.19,error:.018,tactics:1.25,turn:4.8,mobility:1.3},
 expert:{reaction:.16,error:.014,tactics:1.4,turn:5.1,mobility:1.45},
 elite:{reaction:.13,error:.011,tactics:1.55,turn:5.4,mobility:1.6}
});
export const MATCH_MODES=Object.freeze(['lab','training','ffa','gun','tdm','ctf','domination','confirmed']);
export const MATCH_DEFAULTS=Object.freeze({map:'nodo09',mode:'training',bots:4,difficulty:'normal',team:'blue',minutes:15,limit:100,gunKills:5,quality:'adaptive',crateSeconds:35,environment:'day',captureLimit:10,dominationLimit:500});
const outdoors={day:'Día',night:'Noche estrellada',rain:'Lluvioso',storm:'Tormenta'};
export function climateMenu(control,map,requested){
 const kind=map==='galaxy'?'space':map==='complejo09'?'inside':'outside';
 const prev=control.dataset.climate;
 if(prev===kind&&requested===undefined)return;
 const list=kind==='space'?{space:'Órbita permanente',caos:'CAOS'}:kind==='inside'?{interior:'Interior'}:outdoors;
 const current=control.value;
 if(prev&&current)control.dataset[prev]=current;
 const wanted=requested??control.dataset[kind]??current;
 control.replaceChildren(...Object.entries(list).map(([value,label])=>new Option(label,value)));
 control.value=Object.hasOwn(list,wanted)?wanted:Object.keys(list)[0];
 control.dataset.climate=kind;
 control.disabled=kind==='inside';
}
export function quickConfig(base={},rng=Math.random){const pick=xs=>xs[Math.min(xs.length-1,Math.floor(rng()*xs.length))];return{...base,mode:pick(['ffa','tdm','ctf','domination','confirmed']),bots:pick([4,6,8]),difficulty:pick(['easy','normal','hard']),team:pick(['blue','red']),minutes:pick([20,30]),limit:pick([1500,2000]),captureLimit:pick([75,100]),dominationLimit:pick([4000,5000]),environment:base.map==='galaxy'?(base.environment==='caos'?'caos':'space'):base.map==='complejo09'?'interior':pick(['day','night','rain','storm']),quality:'adaptive'};}
