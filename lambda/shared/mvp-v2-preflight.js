export const MVP_V2_PREFLIGHT = 'mvp-v2-construction-preflight';
export const MVP_V2_PREFLIGHT_REPORT = 'mvp-v2-preflight-report';

export const usesMvpV2Preflight = (workflowId, scope, stages) =>
  workflowId === 'mvp-v2' &&
  scope === 'mvp-v2' &&
  stages.some(({ stageId }) => stageId === MVP_V2_PREFLIGHT);

// Read the current attempt only. An older PASS must not let a failed retry
// proceed into Construction.
export const preflightBlocker = (rows, stageInstanceId, attempt) => {
  const current = rows.filter(
    (row) =>
      row.created_by_stage_instance_id === stageInstanceId && Number(row.stage_attempt) === attempt,
  );
  if (current.length !== 1)
    return 'Expected one readiness report from the current preflight attempt.';
  const match = current[0].content?.match(/```json\s*\n([\s\S]*?)\n```/i);
  let report;
  try {
    report = JSON.parse(match?.[1]);
  } catch {
    return 'The readiness report is missing its structured check results.';
  }
  const required = ['agent', 'workspace', 'dependencies', 'project-verification', 'aws-emulator'];
  const checks = report?.checks;
  if (!Array.isArray(checks) || checks.length !== required.length) {
    return 'The readiness report must cover all five preflight checks.';
  }
  for (const id of required) {
    const check = checks.find((item) => item?.id === id);
    if (!check || typeof check.evidence !== 'string' || !check.evidence.trim()) {
      return `The readiness report is missing evidence for ${id}.`;
    }
    if (check.status === 'pass') continue;
    if (check.status === 'deferred' && ['project-verification', 'aws-emulator'].includes(id))
      continue;
    return `Preflight blocked by ${id}. See the Construction Preflight report for details.`;
  }
  return null;
};
