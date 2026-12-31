// Synthetic, explicitly fictional public research fixture. Never accepts real applicant data.
export const profile=Object.freeze({skills:["Python","RAG","TypeScript","REST APIs"],degree:"Bachelor's",start:"February 2027",needsSponsorship:true});
export const jobs=Object.freeze([
 {id:"GR-101",company:"Fictional Cedar Systems",title:"Retrieval research intern",region:"Boston",skills:["Python","RAG","PyTorch"],degree:"Bachelor's accepted",sponsorship:"Unknown",source:"GrinderResume fixture GR-101",observed:"2026-12-31"},
 {id:"GR-102",company:"Fictional Juniper Labs",title:"AI systems engineer",region:"Bay Area",skills:["Python","TypeScript","REST APIs"],degree:"Bachelor's accepted",sponsorship:"Available in fixture",source:"GrinderResume fixture GR-102",observed:"2026-12-31"},
 {id:"GR-103",company:"Fictional Fern AI",title:"Machine learning research intern",region:"Boston",skills:["Python","PyTorch","CUDA"],degree:"Master's required",sponsorship:"Unknown",source:"GrinderResume fixture GR-103",observed:"2026-12-31"}
]);
export const peers=Object.freeze([{name:"Cedar Employer Board",region:"Boston",capability:"Public fictional employer opportunity catalog",url:"http://localhost:8081/cedar_board"},{name:"TNJobs Pay",region:"Tamil Nadu",capability:"External public jobs and salary reads",url:"https://pay.tnjobs.site/tnjobs_pay"}]);
export function search(region="All"){return {fictional:true,roles:jobs.filter(j=>region==="All"||j.region===region),coverage:"Three fictional local jobs; not a real-world job search."};}
export function fit(id){const j=jobs.find(x=>x.id===id);if(!j)return {ok:false,reason:"Unknown local role ID"};return {fictional:true,role:j,matched:j.skills.filter(x=>profile.skills.includes(x)),gaps:j.skills.filter(x=>!profile.skills.includes(x)),degreeStatus:j.degree==="Master's required"?"Does not meet fixture degree condition":"Fixture degree condition met",sponsorship:j.sponsorship,notice:"Not a hiring prediction."};}
export function inbox(){return {fictional:true,events:[{id:"IN-1",subject:"Fictional recruiter: confirm interview availability",action:"Review and reply manually",observed:"2026-12-31"}],source:"Public synthetic inbox fixture; no Gmail access"};}
export function getState(){return {fictional:true,profile,peers,coverage:search(),inboxNotice:"A separate synthetic inbox read is independent of opportunity search."};}
