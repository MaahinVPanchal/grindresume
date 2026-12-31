export const challengeStage = import.meta.env["VITE_GRINDUP_HACKATHON_DEPLOY"] === "1";
export const publicBrand = challengeStage ? "GrindRelay" : "GrinderResume";
