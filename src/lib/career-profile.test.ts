import {expect,it} from "vitest";
import {draftPublicKeywords,emptyCareerGoal,goalEvidence,rankRetrievedJobs} from "./career-profile";
it("drafts only non-sensitive role and location, excluding local skills and experience",()=>{
 const profile={role:"AI research intern",location:"London",skills:"Python, RAG",experience:"Early career"};
 expect(draftPublicKeywords(profile)).toBe("AI research intern London");
 expect(draftPublicKeywords({...profile,role:"my@email.example"})).toBeNull();
 expect(draftPublicKeywords({...profile,role:"resume upload"})).toBeNull();
 expect(draftPublicKeywords(emptyCareerGoal)).toBeNull();
});
it("uses literal title and location tokens rather than inferred eligibility",()=>{
 const profile={role:"AI research intern",location:"London",skills:"Python, AI",experience:"Early career"};
 expect(goalEvidence(profile,{title:"AI Research Internship",location:"London, UK"})).toEqual({roleMatches:["ai","research"],skillMatches:["ai"],descriptionSkillMatches:[],locationMatches:["london"],hasDescription:false,hasGoal:true});
 expect(goalEvidence(profile,{title:"Training technician",location:"Paris"}).roleMatches).toEqual([]);
});

it("ranks five from the same ten provider rows differently for different reviewed goals; ties retain source order",()=>{
 const rows=Array.from({length:10},(_,index)=>({id:index,title:index%2?"Frontend React engineer":"Python research intern",location:index%2?"Berlin":"London",...(index===0?{description:"Build retrieval systems with RAG and vector databases."}:{})}));
 const ai={role:"research intern",location:"London",skills:"Python, RAG",experience:"Early career"};
 const web={role:"Frontend engineer",location:"Berlin",skills:"React",experience:"Experienced"};
 const x=rankRetrievedJobs(ai,rows),y=rankRetrievedJobs(web,rows);
 expect(x.retrieved).toBe(10);expect(x.items.map(i=>i.job.id)).toEqual([0,2,4,6,8]);
 expect(y.items.map(i=>i.job.id)).toEqual([1,3,5,7,9]);
 expect(x.items[0]?.evidence.descriptionSkillMatches).toEqual(["rag"]);
 expect(x.items[1]?.evidence.hasDescription).toBe(false);
 expect(rankRetrievedJobs(emptyCareerGoal,rows).items.map(i=>i.job.id)).toEqual([0,1,2,3,4]);
 expect(rankRetrievedJobs({...emptyCareerGoal,experience:"Experienced"},rows).items.map(i=>i.job.id)).toEqual([0,1,2,3,4]);
});
