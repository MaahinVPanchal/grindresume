import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ResumePrivacy } from "@/components/ResumePrivacy";

const mocks = vi.hoisted(() => ({ insert: vi.fn(), remove: vi.fn(), sharing: vi.fn() }));
vi.mock("@/lib/community", () => ({
  employersFrom: () => [],
  getSharing: async () => true,
  setSharing: mocks.sharing,
}));
vi.mock("@/components/CompanyConfirmation", () => ({ CompanyConfirmation: () => null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      if (table === "shared_companies")
        return { select: () => ({ eq: async () => ({ data: [] }) }) };
      return {
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }),
        insert: mocks.insert,
        delete: () => ({ eq: mocks.remove }),
      };
    },
  },
}));

it("allows independent revocation without opening a resume and reports failed updates", async () => {
  mocks.insert.mockResolvedValue({ error: null });
  mocks.remove
    .mockResolvedValueOnce({ error: new Error("Offline") })
    .mockResolvedValueOnce({ error: null });
  render(<ResumePrivacy resume={null} userId="owner" />);
  fireEvent.click(screen.getByText("Resume data use & employer sharing"));
  expect(await screen.findByText("Excluded from exports")).toBeVisible();
  const consent = screen.getByLabelText(/Allow my chat/);
  const sharing = screen.getByLabelText("Share my past employers");
  expect(consent).not.toBeChecked();
  expect(sharing).toBeChecked();
  await act(async () => fireEvent.click(consent));
  expect(mocks.insert).toHaveBeenCalledWith({ user_id: "owner" });
  expect(consent).toBeChecked();
  await act(async () => fireEvent.click(consent));
  expect(screen.getByRole("alert")).toHaveTextContent("Couldn’t save");
  expect(consent).toBeChecked();
  await act(async () => fireEvent.click(consent));
  expect(mocks.remove).toHaveBeenCalledWith("user_id", "owner");
  expect(consent).not.toBeChecked();
  expect(sharing).toBeChecked();
  await act(async () => fireEvent.click(sharing));
  expect(mocks.sharing).toHaveBeenCalledWith("owner", false);
  expect(sharing).not.toBeChecked();
});
