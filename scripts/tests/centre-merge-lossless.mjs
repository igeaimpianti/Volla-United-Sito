import assert from 'node:assert/strict';import{mergeFixtures,matchIdentity}from '../../match-merge.js';
const a=(id,changes={})=>({source:'app',fixtureKey:id,team:'2016 Rossa',kind:'FIGC',opponent:'Golden Top',day:'2026-12-19',time:'16:00',side:'home',...changes});
const f=(id,changes={})=>({source:'calendar',fixtureKey:id,team:'2016 ROSSA',kind:'FIGC · GIRONE 19',opponent:'GOLDEN TOP SSD',day:'2026-12-20',time:'17:00',side:'home',round:8,...changes});
const count=(rows,n)=>assert.equal(mergeFixtures(rows).length,n);
count([a('a'),f('f')],1);
let moved=mergeFixtures([a('a',{day:'2026-12-22',time:'18:30'}),f('f')]);assert.equal(moved[0].day,'2026-12-22');assert.equal(moved[0].time,'18:30');assert.equal(matchIdentity(moved[0]),matchIdentity(a('a')));
count([a('a'),a('b',{team:'2016 Nera'}),f('f')],2);
count([a('a'),a('b',{time:'17:00'}),f('f',{day:'2026-12-19',time:'16:00'})],2);
count([a('a'),a('b'),f('f')],3); // ambiguity: don't hide a real fixture
count([a('a'),a('b',{opponent:'Casarea'}),f('f')],2);
count([a('a',{kind:'AMICHEVOLE'}),f('f')],2);
count([a('a',{day:'2026-12-01'}),f('f')],2);
count([a('a',{side:'away'}),f('f')],2);
count([a('a',{opponent:'Casarea SQ A'}),f('f',{opponent:'Real Casarea SQ B'})],2);
const pro={source:'first-team',team:'PRIMA SQUADRA',kind:'Promozione',opponent:'Caprese',day:'2027-01-20',side:'home',round:18};
const cup={...pro,kind:'Coppa',leg:2,round:null};
count([pro,cup],2);
const official=mergeFixtures([], [{...pro,day:'2027-01-21'},{...pro,day:'2027-01-22'}]);assert.equal(official.length,1);assert.equal(official[0].day,'2027-01-22');

console.log('PASS fixture reconciliation regression scenarios');
