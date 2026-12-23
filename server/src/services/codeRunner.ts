import { CodeLanguage, ProblemRecord } from '../types.js';
import { config } from '../config.js';

export interface CodeRunResult {
  engine: 'external-judge0' | 'safe-static-sandbox';
  status: 'passed' | 'partial' | 'failed';
  passed: number;
  total: number;
  executionNote: string;
  cases: {
    id: string;
    name: string;
    passed: boolean;
    message: string;
    expected: string;
    actual: string;
    points: number;
  }[];
  diagnostics: string[];
  complexityHint: string;
  securityNotice: string;
}

const LANGUAGE_PATTERNS: Record<CodeLanguage, { classRe: RegExp; methodRe: RegExp; braceCheck: boolean }> = {
  typescript: { classRe: /\b(class|interface|enum|export)\b/, methodRe: /\b(function|public|private|protected|\w+\s*\()/, braceCheck: true },
  java: { classRe: /\b(class|interface|enum|record)\b/, methodRe: /\b(public|private|protected|void|boolean|static)\b/, braceCheck: true },
  cpp: { classRe: /\b(class|struct|enum)\b/, methodRe: /\b(virtual|override|public:|private:|const)\b/, braceCheck: true },
  python: { classRe: /\bclass\s+\w+/, methodRe: /\bdef\s+\w+\s*\(/, braceCheck: false },
};

function stripCommentsAndStrings(code: string, language: CodeLanguage): string {
  // Remove block comments, line comments, and quoted string literals so keywords/braces inside them don't cause false positives
  let out = code.replace(/\/\*[\s\S]*?\*\//g, ' ');
  if (language === 'python') {
    out = out.replace(/#.*$/gm, ' ');
  } else {
    out = out.replace(/\/\/.*$/gm, ' ');
  }
  out = out.replace(/`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""');
  return out;
}

function checkBalancedBraces(code: string): string | null {
  let curly = 0;
  let paren = 0;
  for (const ch of code) {
    if (ch === '{') curly++;
    if (ch === '}') curly--;
    if (ch === '(') paren++;
    if (ch === ')') paren--;
    if (curly < 0) return 'Syntax diagnostic: unexpected closing brace `}`.';
    if (paren < 0) return 'Syntax diagnostic: unexpected closing parenthesis `)`.';
  }
  if (curly !== 0) return `Syntax diagnostic: unbalanced curly braces (${curly > 0 ? 'missing }' : 'extra }'}).`;
  if (paren !== 0) return `Syntax diagnostic: unbalanced parentheses (${paren > 0 ? 'missing )' : 'extra )'}).`;
  return null;
}

/**
 * Security: Untrusted user code is NEVER executed on the application server.
 * When JUDGE0_API_URL is set, requests are delegated to an isolated sandbox container.
 * Otherwise, we perform deterministic static, syntax, and OOP contract verification.
 */
export async function verifyCodeSubmission(
  code: string,
  language: CodeLanguage,
  problem?: ProblemRecord | null
): Promise<CodeRunResult> {
  const diagnostics: string[] = [];
  const trimmed = (code || '').trim();

  if (config.judge0ApiUrl) {
    try {
      const langIds: Record<CodeLanguage, number> = { typescript: 74, python: 71, java: 62, cpp: 54 };
      const resp = await fetch(`${config.judge0ApiUrl.replace(/\/$/, '')}/submissions?base64_encoded=false&wait=true`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(config.judge0ApiKey ? { 'X-Auth-Token': config.judge0ApiKey } : {}),
        },
        body: JSON.stringify({ source_code: trimmed, language_id: langIds[language] }),
        signal: AbortSignal.timeout(6000),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { stdout?: string; stderr?: string; compile_output?: string; status?: { description?: string } };
        const ok = !data.stderr && !data.compile_output;
        return {
          engine: 'external-judge0',
          status: ok ? 'passed' : 'failed',
          passed: ok ? 1 : 0,
          total: 1,
          executionNote: `Executed in isolated Judge0 sandbox (${data.status?.description || 'Completed'}).`,
          cases: [{
            id: 'judge0-1',
            name: 'Isolated Sandbox Compilation & Run',
            passed: ok,
            message: ok ? (data.stdout || 'Executed cleanly with zero errors.') : (data.compile_output || data.stderr || 'Execution error'),
            expected: 'Clean compilation and exit code 0',
            actual: data.status?.description || 'Done',
            points: 100,
          }],
          diagnostics: data.compile_output ? [data.compile_output] : data.stderr ? [data.stderr] : [],
          complexityHint: 'Inspect time/space complexity of hot collection lookups (prefer hash maps or heaps for O(1)/O(log N)).',
          securityNotice: 'Code executed remotely in an isolated Judge0 container — never on the DesignForge API server.',
        };
      }
      diagnostics.push('Configured external Judge0 runner did not respond OK; falling back to local safe structural verifier.');
    } catch {
      diagnostics.push('External Judge0 runner unreachable; using local safe structural verifier.');
    }
  }

  if (trimmed.length < 25) {
    return {
      engine: 'safe-static-sandbox',
      status: 'failed',
      passed: 0,
      total: problem?.testCases?.length || 1,
      executionNote: 'Safe static verifier rejected empty or trivial snippet.',
      cases: [],
      diagnostics: ['Code submission is too short. Implement your domain classes, interfaces, and methods.'],
      complexityHint: 'Design core methods with explicit error checks and encapsulated fields.',
      securityNotice: 'Safe Verification Sandbox: Untrusted code is NEVER executed on the application server. Set JUDGE0_API_URL in .env to attach isolated container execution.',
    };
  }

  const cleaned = stripCommentsAndStrings(trimmed, language);
  const rules = LANGUAGE_PATTERNS[language] || LANGUAGE_PATTERNS.typescript;
  if (rules.braceCheck) {
    const braceErr = checkBalancedBraces(cleaned);
    if (braceErr) diagnostics.push(braceErr);
  }
  if (!rules.classRe.test(cleaned)) {
    diagnostics.push(`No class/interface/enum declaration detected for ${language}.`);
  }
  if (!rules.methodRe.test(cleaned)) {
    diagnostics.push(`No method definitions detected for ${language}.`);
  }
  if (/eval\s*\(|child_process|os\.system|Runtime\.getRuntime|system\s*\(/.test(cleaned)) {
    diagnostics.push('Security advisory: potentially unsafe dynamic execution call detected — blocked from execution.');
  }

  // OOP design quality hints
  const hasEncapsulation = /\b(private|protected)\b|self\._/.test(cleaned);
  const hasAbstraction = /\b(interface|abstract|ABC|virtual)\b/.test(cleaned);
  if (!hasEncapsulation) diagnostics.push('Tip: Mark internal state fields private/protected to strengthen encapsulation.');
  if (!hasAbstraction) diagnostics.push('Tip: Introduce an interface or abstract class to decouple swappable policies (DIP/OCP).');

  const testCases = problem?.testCases || [
    {
      id: 'default-1',
      name: 'Class structure defined',
      description: 'Contains structured classes/types for the domain.',
      expectedSymbols: [],
      inputSummary: 'Static OOP analysis',
      expectedOutput: 'At least one class and method defined',
      points: 50,
    },
    {
      id: 'default-2',
      name: 'Encapsulation & abstraction',
      description: 'Uses access modifiers or abstract interfaces.',
      expectedSymbols: [],
      expectedPatterns: ['private|protected|interface|abstract|ABC|virtual'],
      inputSummary: 'SOLID structural verification',
      expectedOutput: 'Clean boundaries present',
      points: 50,
    },
  ];

  const cases = testCases.map((tc) => {
    // Strictly inspect stripped code (`cleaned`) so comments or strings cannot spoof passing tests
    const missingSymbols = (tc.expectedSymbols || []).filter((sym) => {
      const escaped = sym.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return !new RegExp(`\\b\\w*${escaped}\\w*\\b`, 'i').test(cleaned);
    });
    const failedPatterns = (tc.expectedPatterns || []).filter((pat) => {
      try {
        return !new RegExp(pat, 'i').test(cleaned);
      } catch {
        return false;
      }
    });
    const hasFatal =
      diagnostics.some((d) => d.startsWith('Syntax diagnostic')) ||
      diagnostics.some((d) => d.startsWith('No class/interface')) ||
      diagnostics.some((d) => d.startsWith('No method definitions')) ||
      diagnostics.some((d) => d.startsWith('Security advisory'));
    const ok = !hasFatal && missingSymbols.length === 0 && failedPatterns.length === 0;
    return {
      id: tc.id,
      name: tc.name,
      passed: ok,
      message: ok
        ? 'Verified cleanly against design contract.'
        : hasFatal
        ? 'Fix syntax, missing class/method declarations, or security warnings first.'
        : missingSymbols.length > 0
        ? `Missing expected symbol(s) in code: ${missingSymbols.join(', ')}`
        : `Structural expectation not met (${failedPatterns.length} pattern check(s)).`,
      expected: tc.expectedOutput,
      actual: ok ? 'Contract satisfied' : 'Needs revision',
      points: tc.points,
    };
  });

  const passed = cases.filter((c) => c.passed).length;
  return {
    engine: 'safe-static-sandbox',
    status: passed === cases.length ? 'passed' : passed > 0 ? 'partial' : 'failed',
    passed,
    total: cases.length,
    executionNote: `Safe static & contract verification completed (${passed}/${cases.length} checks passed). Configure JUDGE0_API_URL for full remote container compilation.`,
    cases,
    diagnostics,
    complexityHint: problem?.referenceSolution?.complexityNotes || 'Aim for O(1) entity lookups with hash maps and O(log N) priority scheduling.',
    securityNotice: 'Safe Verification Sandbox: Untrusted code is NEVER executed on the DesignForge application server.',
  };
}
