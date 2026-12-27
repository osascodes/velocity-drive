export function shouldKeepWorkspaceRevision(current, incoming) {
  if (!current || !incoming) return true;
  return incoming >= current;
}
