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
export function goalEvidence(goal:CareerGoal,job:{title:string;location:string}){
 const title=tokens(job.title),location=tokens(job.location);
 return {roleMatches:tokens(goal.role).filter(x=>title.includes(x)),skillMatches:tokens(goal.skills).filter(x=>title.includes(x)),locationMatches:tokens(goal.location).filter(x=>location.includes(x)),hasGoal:!!(goal.role.trim()||goal.skills.trim()||goal.location.trim()||goal.experience)};
}
