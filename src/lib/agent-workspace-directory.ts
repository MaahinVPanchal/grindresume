import { FEATURED } from "@/lib/companies";
import { companySlug } from "@/lib/company-slug";

export interface PublicDirectoryCompany {
  name: string;
  domain: string;
  path: string;
}

/** The exact public catalog already rendered by the app, no account or network reads. */
const directory: PublicDirectoryCompany[] = FEATURED.map(([name, domain]) => ({
  name: name!,
  domain: domain!,
  path: "/company/" + companySlug(name!),
}));

export const publicCompanyDirectorySize = directory.length;

/** Bounded local read. Never infer that a catalog entry has an open job. */
export function searchPublicCompanyDirectory(query: string, limit = 6) {
  if (typeof query !== "string" || query.length > 80 || !Number.isInteger(limit) || limit < 1 || limit > 8) {
    return { ok: false as const, reason: "Use a short company name or domain and a limit between 1 and 8.", companies: [] as PublicDirectoryCompany[] };
  }
  const normalized = query.trim().toLowerCase();
  const matches = directory.filter(({ name, domain }) =>
    !normalized || name.toLowerCase().includes(normalized) || domain.toLowerCase().includes(normalized),
  );
  return {
    ok: true as const,
    source: "GrinderResume public Featured company directory",
    totalMatches: matches.length,
    companies: matches.slice(0, limit).map((company) => ({ ...company })),
    notice: "Directory entries only, not verified job openings. Open a company page to research roles separately.",
  };
}

/** Site-owned adapter registered in the native browser runtime, not a private API. */
export const publicCompanyDirectoryAction = {
  name: "search_company_directory",
  description: "Read matching names, domains and real first-party company page paths in GrinderResume's public featured catalog. This does not query accounts, resumes, saved roles or live jobs.",
  effect: "read",
  inputSchema: {
    type: "object",
    properties: {
      query: { type: "string", maxLength: 80, description: "Company name or domain. Empty means browse." },
      limit: { type: "integer", minimum: 1, maximum: 8 },
    },
    required: ["query", "limit"],
    additionalProperties: false,
  },
  execute: ({ query, limit }: { query: string; limit: number }) => searchPublicCompanyDirectory(query, limit),
} as const;
