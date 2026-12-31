import {test} from "node:test";
import assert from "node:assert/strict";
import {search,fit,inbox,getState} from "../career/data.js";
import {registerActions} from "../career/site-actions.js";
import {registerActions as peerBridge} from "../cedar/bridge/bridge-actions.js";
test("local role search is exact and source-backed",()=>{assert.equal(search("Boston").roles.length,2);assert.equal(search("Bay Area").roles.length,1);assert.equal(search("other").roles.length,0);assert.ok(search().roles.every(j=>j.source&&j.observed));});
test("fit is honest about skill gaps, sponsorship and degree",()=>{assert.deepEqual(fit("GR-101").gaps,["PyTorch"]);assert.equal(fit("GR-101").sponsorship,"Unknown");assert.match(fit("GR-103").degreeStatus,/Does not meet/);assert.equal(fit("bogus").ok,false);});
test("independent inbox survives failed role lookup",()=>{assert.equal(fit("bad").ok,false);assert.equal(inbox().events.length,1);assert.match(inbox().source,/no Gmail/);});
test("local tools are read-only and peer sharing is scoped",()=>{const list=[];registerActions({register:a=>list.push(a)});assert.equal(list.length,4);assert.ok(list.every(a=>a.effect==="read"));const remote=[];peerBridge({register:a=>remote.push(a)});assert.deepEqual(remote[0].callerOrigins,["http://127.0.0.1:8080"]);assert.equal(remote[0].execute({region:"Boston"}).roles.length,2);assert.equal(remote[0].execute({region:"Bay Area"}).roles.length,0);assert.ok(getState().fictional);});

