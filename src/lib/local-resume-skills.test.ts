import {File as NativeFile} from "node:buffer";
import {expect,it,vi} from "vitest";
import {candidateSkills,readLocalResumeSkills} from "./local-resume-skills";
it("returns only bounded allowlisted literal candidates, never raw resume/name/email",()=>{
 const r=candidateSkills("Synthetic Candidate fake@example.test. JavaScript, C++, C#, Python, FastAPI, SQL and RAG. A JavaScript developer worked with PostgreSQL.");
 expect(r).toEqual(expect.arrayContaining(["JavaScript","C++","C#","Python","FastAPI","SQL","RAG","PostgreSQL"]));
 expect(r).not.toContain("Java");expect(r).not.toContain("Synthetic Candidate");expect(r.join(",")).not.toContain("@");
});
it("reads text-only synthetic resume locally without fetch",async()=>{
 const fetch=vi.fn();vi.stubGlobal("fetch",fetch);
 try{const file=new NativeFile(["Synthetic candidate fake@example.test. Python, TypeScript, Docker and NLP."],"synthetic.txt",{type:"text/plain"});
 const r=await readLocalResumeSkills(file as unknown as File,()=>{});
 expect(r).toEqual({format:"TXT",skills:["Python","TypeScript","Docker","NLP"]});
 expect(fetch).not.toHaveBeenCalled();
 }finally{vi.unstubAllGlobals();}
});
it("rejects unsupported, empty, oversized and spoofed PDF files",async()=>{
 for(const f of [new NativeFile(["abc"],"file.exe"),new NativeFile([],"resume.txt"),new NativeFile([new Uint8Array(5*1024*1024+1)],"resume.txt"),new NativeFile(["not pdf"],"resume.pdf",{type:"application/pdf"}),new NativeFile(["abc"],"resume.pdf",{type:"text/plain"})])await expect(readLocalResumeSkills(f as unknown as File,()=>{})).rejects.toThrow();
});
