/** Client-only, transient extraction: only allowlisted literal candidate skills survive.
 * The file, its name, contact information and raw text are never returned or stored.
 */
import {extractResume} from "./resume-parse";
const SKILLS=["Python","JavaScript","TypeScript","SQL","Java","C++","C#","React","Angular","Node.js","FastAPI","Flask","Django","HTML","CSS","PostgreSQL","MySQL","MongoDB","Redis","Docker","Kubernetes","Linux","Git","GitHub","AWS","Azure","Google Cloud","Bedrock","Vertex AI","BigQuery","LLM","LLMs","Artificial Intelligence","AI","RAG","NLP","Machine Learning","Deep Learning","Computer Vision","AI Safety","PyTorch","TensorFlow","scikit-learn","OpenCV","YOLO","Pinecone","OpenSearch","Elasticsearch","WebRTC","LiveKit","ElevenLabs","MCP","A2A","REST","GraphQL","CI/CD","Figma","Data Analysis","Pandas","NumPy","Spark","Kafka","Robotics","MATLAB","Rust","Swift","Kotlin","Power BI","Tableau"] as const;
const escape=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
export function candidateSkills(text:string):string[]{
 const bounded=text.slice(0,100_000).replace(/\s+/g," ");
 return SKILLS.filter(skill=>new RegExp("(^|[^\\p{L}\\p{N}+#])"+escape(skill)+"(?=$|[^\\p{L}\\p{N}+#])","iu").test(bounded)).slice(0,30);
}
type Format="PDF"|"DOCX"|"TXT";
export async function readLocalResumeSkills(file:File,onProgress:(n:number)=>void):Promise<{format:Format;skills:string[]}>{
 const ext=file.name.split(".").pop()?.toLowerCase();
 if(ext!=="pdf"&&ext!=="docx"&&ext!=="txt")throw Error("Choose PDF, DOCX or TXT.");
 if(!file.size||file.size>5*1024*1024)throw Error("Choose a non-empty resume up to 5 MB.");
 const expected=ext==="pdf"?["application/pdf"]:ext==="docx"?["application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/zip"]:["text/plain"];
 if(file.type&&file.type!=="application/octet-stream"&&!expected.includes(file.type))throw Error("The file type does not match its extension.");
 const signature=new Uint8Array(await file.slice(0,5).arrayBuffer());
 if(ext==="pdf"&&new TextDecoder().decode(signature)!=="%PDF-")throw Error("This is not a readable PDF.");
 if(ext==="docx"&&!(signature[0]===80&&signature[1]===75&&signature[2]===3&&signature[3]===4))throw Error("This is not a readable DOCX.");
 let text:string;
 if(ext==="txt"){
  if(file.size>100_000)throw Error("Choose a shorter text resume (100 KB or less).");
  text=await file.text();if(text.includes("\0")||text.includes("\uFFFD"))throw Error("Choose a valid UTF-8 text file.");
 }else{
  const parsed=await extractResume(file,onProgress,{localOnly:true,maxPages:10});
  text=parsed.text;
 }
 if(!text.trim())throw Error("No readable text found. Choose a text-based PDF, DOCX or TXT; scanned images are not supported.");
 const skills=candidateSkills(text);
 onProgress(100);
 return {format:ext.toUpperCase() as Format,skills};
}
