export const setupUrl = () => "./index.html";
export const progressUrl = (runId: string) => `./progress.html?runId=${encodeURIComponent(runId)}`;
export const resultUrl = (runId: string) => `./result.html?runId=${encodeURIComponent(runId)}`;
export const getRunId = (search = location.search) => new URLSearchParams(search).get("runId");
