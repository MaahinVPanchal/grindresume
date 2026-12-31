import {fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {LiveAgentJobs} from "./LiveAgentJobs";
vi.mock("@/lib/challenge-stage",()=>({challengeStage:true}));
vi.mock("@/components/SaveRole",()=>({SaveRole:()=> <button>Save role</button>}));
vi.mock("@tanstack/react-router",()=>({Link:({children}:{children:React.ReactNode})=>children}));
afterEach(()=>vi.unstubAllGlobals());
it("starts with public Aback, requires consent and omits stage saved/legacy actions",async()=>{
 const fetch=vi.fn(async(_u:string,_opts:RequestInit)=>new Response(JSON.stringify({discoveryMode:"direct-user-selected",discoveredPage:[],selected:{name:"Aback Jobs",protocol:"A2A 0.3",skill:{name:"Search",description:"Read only"},card:"https://abackjobs.com/.well-known/agent-card.json"},jobs:[{title:"Test role",company:"Example",location:"US",postedAt:"",applyUrl:"https://abackjobs.com/jobs/test"}],receipts:[],fetchedAt:"test",linkKind:"provider"})));
 vi.stubGlobal("fetch",fetch);render(<LiveAgentJobs/>);
 expect(screen.getByRole("combobox",{name:"Public job agent"})).toHaveValue("aback");
 fireEvent.change(screen.getByRole("textbox",{name:"Public job keywords"}),{target:{value:"research intern"}});
 expect(screen.getByRole("button",{name:"Search live agents"})).toBeDisabled();
 expect(fetch).not.toHaveBeenCalled();fireEvent.click(screen.getByRole("checkbox"));fireEvent.click(screen.getByRole("button",{name:"Search live agents"}));
 await waitFor(()=>expect(screen.getByRole("link",{name:"Open Aback job page"})).toBeInTheDocument());
 expect(screen.queryByRole("button",{name:"Save role"})).toBeNull();expect(screen.queryByText("Prepare application")).toBeNull();expect(fetch).toHaveBeenCalledTimes(1);
});
