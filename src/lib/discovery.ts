import { webUrl } from "./evidence";

export function careerLink(url: string) {
  if (!webUrl(url)) return false;
  const u = new URL(url);
  if (/^(?:about|blog|news|press)\./i.test(u.hostname)) return false;
  if (
    /\/(?:about(?:-us)?|blog|news|(?:core-)?values|culture|press|benefits|life-at)(?:[/-]|$)/i.test(
      u.pathname,
    )
  )
    return false;
  return (
    /^(?:careers?|jobs?)\./i.test(u.hostname) ||
    /(^|\.)(greenhouse\.io|ashbyhq\.com|lever\.co|myworkdayjobs\.com|smartrecruiters\.com)$/i.test(
      u.hostname,
    ) ||
    /\/(?:careers?|jobs?|positions?|openings?|open-(?:roles|positions)|join-us|work-with-us)(?:\/|$)/i.test(
      u.pathname,
    )
  );
}

export function postingLink(url: string) {
  if (!careerLink(url)) return false;
  const u = new URL(url);
  const parts = u.pathname.split("/").filter(Boolean);
  if (
    parts.length === 1 &&
    /^(?:careers?|jobs?)\./i.test(u.hostname) &&
    !/\.(?:ashbyhq\.com|lever\.co)$/.test(u.hostname)
  ) {
    return /\d{4,}|(?:engineer|manager|designer|analyst|developer|scientist)/i.test(parts[0] || "");
  }
  return (
    parts.length >= 2 &&
    !/\/(?:careers?|jobs?|open-roles|positions|search|teams?|locations?|apply|faq|internships|departments|job-board)\/?$/i.test(
      u.pathname,
    )
  );
}

// Strip trackers while retaining query parameters that distinguish postings (e.g. gh_jid).
export function listingKey(url: string) {
  const u = new URL(url);
  for (const key of [...u.searchParams.keys()])
    if (/^(utm_|ref$|source$|gh_src$)/i.test(key)) u.searchParams.delete(key);
  u.searchParams.sort();
  return u.hostname.replace(/^www\./, "") + u.pathname.replace(/\/$/, "") + u.search;
}
