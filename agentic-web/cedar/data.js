export const jobs=Object.freeze([
 {id:"CEDAR-01",company:"Fictional Cedar Employer Board",title:"Agent reliability research intern",region:"Boston",skills:["Python","RAG","evaluation"],degree:"Bachelor's accepted",sponsorship:"Unknown",source:"Cedar fixture CEDAR-01",observed:"2026-12-31"},
 {id:"CEDAR-02",company:"Fictional Cedar Employer Board",title:"Distributed AI developer",region:"Boston",skills:["TypeScript","Python","distributed systems"],degree:"Bachelor's accepted",sponsorship:"Unknown",source:"Cedar fixture CEDAR-02",observed:"2026-12-31"}
]);
export function search(region="All"){return {fictional:true,roles:jobs.filter(j=>region==="All"||j.region===region),coverage:"Two fictional roles. No actual hiring."};}
