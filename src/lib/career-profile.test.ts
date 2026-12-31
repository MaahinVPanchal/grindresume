import {expect,it} from "vitest";
import {draftPublicKeywords,emptyCareerGoal,goalEvidence} from "./career-profile";
it("drafts only non-sensitive role and location, excluding local skills and experience",()=>{
 const profile={role:"AI research intern",location:"London",skills:"Python, RAG",experience:"Early career"};
 expect(draftPublicKeywords(profile)).toBe("AI research intern London");
 expect(draftPublicKeywords({...profile,role:"my@email.example"})).toBeNull();
 expect(draftPublicKeywords({...profile,role:"resume upload"})).toBeNull();
 expect(draftPublicKeywords(emptyCareerGoal)).toBeNull();
});
it("uses literal title and location tokens rather than inferred eligibility",()=>{
 const profile={role:"AI research intern",location:"London",skills:"Python, AI",experience:"Early career"};
 expect(goalEvidence(profile,{title:"AI Research Internship",location:"London, UK"})).toEqual({roleMatches:["ai","research"],skillMatches:["ai"],locationMatches:["london"],hasGoal:true});
 expect(goalEvidence(profile,{title:"Training technician",location:"Paris"}).roleMatches).toEqual([]);
});
