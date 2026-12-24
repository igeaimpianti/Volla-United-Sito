import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../news-schedule.js',import.meta.url),'utf8');
const {romeInput,fromRomeInput,publicationState,publicationFor}=await import('data:text/javascript;charset=utf-8,'+encodeURIComponent(source));
const now=Date.parse('2026-12-24T01:00:00Z');
test('Mezzanotte di Natale in Italia equivale alle 23 UTC del giorno prima',()=>{
 assert.equal(fromRomeInput('2026-12-25T00:00'),'2026-12-24T23:00:00.000Z');
 assert.equal(romeInput('2026-12-24T23:00:00Z'),'2026-12-25T00:00');
 assert.equal(fromRomeInput('2027-07-14T20:30'),'2027-07-14T18:30:00.000Z');
 assert.throws(()=>fromRomeInput('2027-03-28T02:30'),/non esiste/);
 assert.throws(()=>fromRomeInput('2027-10-31T02:30'),/ambiguo/);
 assert.throws(()=>fromRomeInput('2027-02-31T02:30'),/non esiste/);
});
test('Bozza, programma, pubblica subito, conserva la data pubblicata',()=>{
 let scheduled=publicationFor('scheduled',null,'2026-12-25T00:00',now);
 assert.deepEqual(scheduled,{published:true,published_at:'2026-12-24T23:00:00.000Z'});
 assert.equal(publicationState(scheduled,now),'scheduled');
 assert.equal(publicationState(scheduled,Date.parse(scheduled.published_at)),'published');
 assert.deepEqual(publicationFor('draft',scheduled,'',now),{published:false,published_at:null});
 assert.equal(publicationFor('now',scheduled,'',now).published_at,new Date(now).toISOString());
 assert.equal(publicationFor('now',scheduled,'',Date.parse(scheduled.published_at)+1000).published_at,scheduled.published_at);
 assert.throws(()=>publicationFor('scheduled',scheduled,'2026-12-26T00:00',Date.parse(scheduled.published_at)+1000),/già online/);
 assert.throws(()=>publicationFor('scheduled',null,'2026-12-24T02:00',now),/futura/);
});
