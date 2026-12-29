import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Resume } from "@/lib/resume-model";
import { CompanySharing } from "./CompanySharing";
import { Button } from "./Button";

function TrainingConsent({ userId }: { userId: string }) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setError("");
    supabase
      .from("training_consent")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setError("Couldn’t load your export preference.");
        else setEnabled(!!data);
      });
    return () => {
      active = false;
    };
  }, [userId, revision]);

  async function toggle() {
    setBusy(true);
    setError("");
    try {
      const table = supabase.from("training_consent");
      const result = enabled
        ? await table.delete().eq("user_id", userId)
        : await table.insert({ user_id: userId });
      if (result.error) throw result.error;
      setEnabled(!enabled);
    } catch {
      setError("Couldn’t save your export preference.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1 pb-3">
      <label className="flex items-center gap-2 font-medium">
        <input
          type="checkbox"
          disabled={enabled === null || busy}
          checked={!!enabled}
          onChange={toggle}
        />
        Allow my chat and quiz history in AI fine-tuning exports
      </label>
      <p className="text-xs text-muted-foreground">
        This includes past and future chats, resume details in chat context, and submitted quizzes.
        Only authorized admins can export them. Turning this off excludes your history from future
        exports. It can’t recall earlier copies.
      </p>
      {error ? (
        <p role="alert">
          {error}{" "}
          <Button className="underline" onClick={() => setRevision((r) => r + 1)}>
            Reload
          </Button>
        </p>
      ) : (
        <p role="status" className="text-xs">
          {busy
            ? "Saving…"
            : enabled === null
              ? "Checking export preference…"
              : enabled
                ? "Exports allowed"
                : "Excluded from exports"}
        </p>
      )}
    </div>
  );
}

export function ResumePrivacy({ userId, resume }: { userId: string; resume: Resume | null }) {
  return (
    <details className="mb-4 rounded-lg border bg-glass p-4 text-sm">
      <summary className="cursor-pointer font-medium">
        <ShieldCheck className="mr-2 inline h-4 w-4" />
        Resume data use &amp; employer sharing
      </summary>
      <div className="mt-3 space-y-3">
        <p>
          Files are read in your browser. The original, extracted text, edits and saved versions
          stay in your private cloud workspace. Uploading sends extracted text to the AI provider
          for organization.
        </p>
        <p>
          AI tools use the text or resume you select. Chats save questions, answers and context. To
          stop using a resume in chat, detach it and start fresh. Employers don’t receive your
          resume through this workspace.
        </p>
        <TrainingConsent userId={userId} />
        <CompanySharing userId={userId} resume={resume} />
      </div>
    </details>
  );
}
