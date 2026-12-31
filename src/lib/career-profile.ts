/** Ephemeral visitor input. No resume, identity, storage, or network access. */
export type CareerGoal={role:string;location:string;skills:string;experience:string};
export const emptyCareerGoal:CareerGoal={role:"",location:"",skills:"",experience:""};
export function draftPublicKeywords(goal:CareerGoal):string|null{
 const draft=[goal.role.trim(),goal.location.trim()].filter(Boolean).join(" ").replace(/\s+/g," ");
 if(draft.length<2||draft.length>80||! /^[\p{L}\p{N} .+#&(),/-]+$/u.test(draft)||/(https?:|www\.|\d{7,}|\b(?:email|phone|password|resume|r\u00e9sum\u00e9|cv|address)\b)/i.test(draft))return null;
 return draft;
}
const ignored=new Set(["a","an","and","the","in","at","for","with","or","of","to"]);
function tokens(s:string){return [...new Set((s.toLocaleLowerCase().match(/[\p{L}\p{N}+#]+/gu)||[]).filter(t=>t.length>1&&!ignored.has(t)))];}
/** Compare user's reviewed goal phrases with only source-returned text. This is
 * local relevance ordering, not a full CV/JD ATS score or eligibility decision. */
type JobEvidenceInput={title:string;location:string;description?:string};
function skillTerms(s:string){return [...new Set(s.split(/[,;\n]/).map(x=>x.trim().toLocaleLowerCase()).filter(Boolean))].slice(0,30)}
function containsPhrase(source:string,phrase:string){
 const phraseTokens=(v:string)=>(v.toLocaleLowerCase().match(/[\p{L}\p{N}+#]+/gu)||[]).join(" ");
 const subject=" "+phraseTokens(source)+" ",term=phraseTokens(phrase);
 return !!term&&subject.includes(" "+term+" ");
}
export function goalEvidence(goal:CareerGoal,job:JobEvidenceInput){
 const title=tokens(job.title),location=tokens(job.location),description=job.description?.trim()??"";
 const skillMatches=skillTerms(goal.skills).filter(x=>containsPhrase(job.title,x));
 const descriptionSkillMatches=description?skillTerms(goal.skills).filter(x=>containsPhrase(description,x)&&!skillMatches.includes(x)):[];
 return {roleMatches:tokens(goal.role).filter(x=>title.includes(x)),skillMatches,descriptionSkillMatches,locationMatches:tokens(goal.location).filter(x=>location.includes(x)),hasDescription:!!description,hasGoal:!!(goal.role.trim()||goal.skills.trim()||goal.location.trim()||goal.experience)};
}
export function rankRetrievedJobs<T extends JobEvidenceInput>(goal:CareerGoal,jobs:readonly T[],limit=5){
 const hasPreferences=!!(goal.role.trim()||goal.skills.trim()||goal.location.trim());
 const ranked=jobs.slice(0,20).map((job,index)=>{
  const evidence=goalEvidence(goal,job);
  // A count is used internally only to order literal evidence; never a displayed
  // ATS percentage or a claim of qualification. Keep source order for all ties.
  const weight=evidence.roleMatches.length*3+(evidence.skillMatches.length+evidence.descriptionSkillMatches.length)*4+evidence.locationMatches.length*2;
  return {job,evidence,index,weight};
 });
 if(hasPreferences)ranked.sort((a,b)=>b.weight-a.weight||a.index-b.index);
 return {items:ranked.slice(0,Math.min(5,Math.max(0,limit))),hasPreferences,retrieved:ranked.length};
}
