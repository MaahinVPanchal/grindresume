import { describe, expect, it } from "vitest";
import { FEATURED } from "@/lib/companies";
import { searchPublicCompanyDirectory, publicCompanyDirectorySize, publicCompanyDirectoryAction } from "@/lib/agent-workspace-directory";
describe("Agent Workspace public directory", () => {
  it("uses the same public featured catalog and canonical route as Discover", () => {
    expect(publicCompanyDirectorySize).toBe(FEATURED.length);
    const result=searchPublicCompanyDirectory(" OpenAI ",3);
    expect(result.ok).toBe(true);
    expect(result.companies).toEqual([{name:"OpenAI",domain:"openai.com",path:"/company/openai"}]);
    expect(JSON.stringify(result)).not.toMatch(/email|user_id|resume|saved_roles/);
  });
  it("bounds public reads and exposes only the read action", () => {
    expect(searchPublicCompanyDirectory("",8).companies).toHaveLength(8);
    expect(searchPublicCompanyDirectory("",9).ok).toBe(false);
    expect(searchPublicCompanyDirectory("x".repeat(81),2).ok).toBe(false);
    expect(searchPublicCompanyDirectory("does-not-exist-xyz",2).companies).toEqual([]);
    expect(publicCompanyDirectoryAction.effect).toBe("read");
    expect(publicCompanyDirectoryAction.execute({query:"anthropic.com",limit:1}).companies[0]?.path).toBe("/company/anthropic");
  });
});
