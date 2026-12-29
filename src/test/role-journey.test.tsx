import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({
  find: vi.fn(),
  extract: vi.fn(),
  order: vi.fn(),
  history: vi.fn(),
  create: vi.fn(),
  search: { company: "Example", role: "Engineer", url: "https://example.org/jobs/1" },
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: object) => ({
    options,
    useSearch: () => mocks.search,
    useParams: () => ({ name: "example" }),
  }),
  Link: ({ children, search, to }: { children: ReactNode; search?: object; to: string }) => (
    <a href={to} data-search={JSON.stringify(search)}>
      {children}
    </a>
  ),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/components/Shell", () => ({
  Shell: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/components/ChatPanel", () => ({ ChatPanel: () => null }));
vi.mock("@/components/ApplicationBrief", () => ({ ApplicationBrief: () => null }));
vi.mock("@/lib/keys", () => ({ useKeys: () => ({}) }));
vi.mock("@/lib/research.functions", () => ({
  findCareers: mocks.find,
  extractPage: mocks.extract,
}));
vi.mock("@/lib/quiz.functions", () => ({ createQuiz: mocks.create, submitQuiz: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: {} } }) },
    from: (name: string) => ({
      select: () => ({
        order: name === "resumes" ? mocks.order : () => ({ limit: mocks.history }),
      }),
    }),
  },
}));

import { Route as CompanyRoute } from "@/routes/company.$name";
import { Route as QuizRoute } from "@/routes/quiz";

const Company = CompanyRoute.options.component as () => ReactNode;
const Quiz = QuizRoute.options.component as () => ReactNode;

function pending<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

beforeEach(() => vi.clearAllMocks());

describe("Company to quiz journey", () => {
  it("preserves the snapshot through a failed refresh, and retries", async () => {
    const checkedAt = "2026-12-29T08:05:06.000Z";
    const snapshot = {
      ok: true,
      checkedAt,
      warning: "",
      careerPages: [],
      companyPages: [],
      roles: [
        {
          title: "Engineer",
          url: mocks.search.url,
          source: "example.org",
          snippet: "Paris",
          published: null,
          workMode: "Hybrid",
          salary: "€90k",
        },
      ],
    };
    mocks.find
      .mockResolvedValueOnce(snapshot)
      .mockRejectedValueOnce(new Error("Offline"))
      .mockResolvedValueOnce(snapshot);
    render(<Company />);
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    const link = await screen.findByRole("link", { name: "Start Fit Quiz" });
    expect(JSON.parse(link.getAttribute("data-search")!)).toEqual(mocks.search);
    expect(screen.getByText(/€90k · Hybrid/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("retry");
    expect(screen.getByText("Engineer")).toBeInTheDocument();
    expect(screen.getByText(/unique listing links/)).toHaveTextContent(
      new Date(checkedAt).toLocaleString(),
    );
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Retry" })));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(mocks.find).toHaveBeenCalledTimes(3);
  });

  it("never flashes empty states and uses the selected posting without attaching a resume by default", async () => {
    const resumes = pending<{ data: unknown[] }>(),
      history = pending<{ data: unknown[] }>();
    mocks.order.mockReturnValue(resumes.promise);
    mocks.history.mockReturnValue(history.promise);
    const description = "Develop and maintain systems. ".repeat(6);
    mocks.extract.mockResolvedValue({ ok: true, content: description });
    mocks.create.mockResolvedValue({ ok: false, error: "Test finished" });
    render(<Quiz />);
    expect(await screen.findByText("Loading resumes…")).toBeInTheDocument();
    expect(screen.getByText("Loading quizzes…")).toBeInTheDocument();
    expect(screen.queryByText(/None yet|No saved resume/)).toBeNull();
    await waitFor(() => expect(screen.getByLabelText("Job description")).toHaveValue(description));
    await act(async () => {
      resumes.resolve({ data: [{ id: "r", title: "Resume" }] });
      history.resolve({ data: [] });
    });
    expect(screen.getByText("None yet.")).toBeInTheDocument();
    expect(screen.getByLabelText("Resume")).toHaveValue("");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Create my 3/ })));
    expect(mocks.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        company: "Example",
        jobUrl: mocks.search.url,
        jobText: description,
        resumeId: undefined,
      }),
    });
  });
});
