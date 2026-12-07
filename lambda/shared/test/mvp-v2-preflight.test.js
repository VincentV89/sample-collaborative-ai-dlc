import { describe, expect, it } from 'vitest';
import { MVP_V2_PREFLIGHT, preflightBlocker, usesMvpV2Preflight } from '../mvp-v2-preflight.js';

const checks = ['agent', 'workspace', 'dependencies', 'project-verification', 'aws-emulator'].map(
  (id) => ({ id, status: 'pass', evidence: 'Check completed.' }),
);
const row = (results, attempt = 1) => ({
  created_by_stage_instance_id: 'preflight-instance',
  stage_attempt: attempt,
  content: '```json\n' + JSON.stringify({ checks: results }) + '\n```',
});

describe('MVP v2 Construction Preflight', () => {
  it('only opts in the MVP v2 plan with the preflight stage', () => {
    const stages = [{ stageId: MVP_V2_PREFLIGHT }];
    expect(usesMvpV2Preflight('mvp-v2', 'mvp-v2', stages)).toBe(true);
    expect(usesMvpV2Preflight('mvp-v2', 'mvp-v2', [])).toBe(false);
    expect(usesMvpV2Preflight('aidlc-v2', 'mvp-v2', stages)).toBe(false);
  });

  it('accepts absent project and emulator commands as explicit deferrals', () => {
    const results = checks.map((check, index) =>
      index >= 3 ? { ...check, status: 'deferred' } : check,
    );
    expect(preflightBlocker([row(results)], 'preflight-instance', 1)).toBeNull();
  });

  it('blocks a required check failure even if the previous attempt passed', () => {
    const failed = checks.map((check) =>
      check.id === 'dependencies' ? { ...check, status: 'fail' } : check,
    );
    expect(preflightBlocker([row(checks, 0), row(failed)], 'preflight-instance', 1)).toMatch(
      /blocked by dependencies/,
    );
    expect(preflightBlocker([row(checks, 0)], 'preflight-instance', 1)).toMatch(/current/);
  });
});
