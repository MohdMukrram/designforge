import { CodeLanguage, DesignPatternRecord } from '../types.js';

export interface PatternCheckItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface PatternCheckResult {
  passed: boolean;
  status: 'passed' | 'partial' | 'failed';
  score: number;
  passedCount: number;
  totalCount: number;
  language: CodeLanguage;
  patternSlug: string;
  patternName: string;
  checks: PatternCheckItem[];
  diagnostics: string[];
  summary: string;
  xpEarned?: number;
  securityNotice: string;
}

function stripCommentsAndStrings(code: string, language: CodeLanguage): string {
  // Remove block comments, line comments, Python triple-quoted docstrings, and string literals
  let out = code.replace(/\/\*[\s\S]*?\*\//g, ' ');
  if (language === 'python') {
    out = out.replace(/"""[\s\S]*?"""|'''[\s\S]*?'''/g, '""');
    out = out.replace(/#.*$/gm, ' ');
  } else {
    out = out.replace(/\/\/.*$/gm, ' ');
  }
  out = out.replace(/`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""');
  return out;
}

function checkBalancedDelimiters(cleaned: string, language: CodeLanguage): string | null {
  const stack: string[] = [];
  const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
  const checkCurlies = language !== 'python';
  for (const ch of cleaned) {
    if (ch === '(' || ch === '[' || (checkCurlies && ch === '{')) {
      stack.push(ch);
    } else if (ch === ')' || ch === ']' || (checkCurlies && ch === '}')) {
      const top = stack.pop();
      if (top !== pairs[ch]) {
        return `Syntax error: unmatched or unexpected \`${ch}\`.`;
      }
    }
  }
  if (stack.length > 0) {
    const unclosed = stack[stack.length - 1];
    const need = unclosed === '(' ? ')' : unclosed === '[' ? ']' : '}';
    return `Syntax error: unclosed \`${unclosed}\` (missing \`${need}\`).`;
  }
  return null;
}

function hasClassDecl(cleaned: string, language: CodeLanguage): boolean {
  if (language === 'python') return /\bclass\s+[A-Za-z_]\w*/.test(cleaned);
  if (language === 'cpp') return /\b(class|struct)\s+[A-Za-z_]\w*/.test(cleaned);
  return /\b(class|interface|abstract\s+class|record)\s+[A-Za-z_]\w*/.test(cleaned);
}

function hasMethodDecl(cleaned: string, language: CodeLanguage): boolean {
  if (language === 'python') return /\bdef\s+[A-Za-z_]\w*\s*\([^)]*\)\s*:/.test(cleaned);
  if (language === 'cpp') {
    return /\b[A-Za-z_][\w:<>,&\s*]*\s+[A-Za-z_]\w*\s*\([^;)]*\)\s*(const\s*)?(override\s*)?(\{|;|=\s*0)/.test(cleaned);
  }
  return /\b(public|private|protected|static|async|virtual|abstract|def|function|\w+)\s*[A-Za-z_]\w*\s*\([^)]*\)\s*(:|\{|;|=>)/.test(cleaned);
}

function hasBodyContent(cleaned: string, language: CodeLanguage): boolean {
  if (language === 'python') {
    const nonEmptyLines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
    return nonEmptyLines.length >= 4 && nonEmptyLines.some((l) => /^\s{2,}\S/.test(l));
  }
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return false;
  return match[0].replace(/[{} \t\r\n]/g, '').length >= 10;
}

function hasIdentifier(cleaned: string, pattern: RegExp): boolean {
  return pattern.test(cleaned);
}

function countKeyword(cleaned: string, re: RegExp): number {
  return (cleaned.match(re) || []).length;
}

interface PatternRule {
  label: string;
  check: (cleaned: string, language: CodeLanguage) => boolean;
  failHint: string;
}

const PATTERN_RULES: Record<string, PatternRule[]> = {
  singleton: [
    {
      label: 'Restricted instantiation (private constructor or __new__)',
      check: (c, l) =>
        l === 'python'
          ? /\bdef\s+__new__\s*\(/.test(c)
          : /\bprivate\s+(constructor|[A-Z]\w*\s*\()/.test(c) || /private:\s*[\s\S]*?[A-Z]\w*\s*\(/.test(c),
      failHint: 'Prevent external instantiation using a private constructor (TS/Java/C++) or __new__ (Python).',
    },
    {
      label: 'Single cached instance field',
      check: (c, l) =>
        l === 'python'
          ? /\b_\w*instance\w*\s*=|\b__instance\b/.test(c)
          : /\bstatic\b[\s\S]{0,60}\b(instance|inst|singleton)\w*\b/i.test(c),
      failHint: 'Store the single instance in a static field (or `_instance` class attribute in Python).',
    },
    {
      label: 'Global access method (getInstance / get_instance)',
      check: (c, l) =>
        l === 'python'
          ? /\bdef\s+(get_instance|getInstance)\s*\(|\bdef\s+__new__\s*\(/.test(c)
          : /\bstatic\b[\s\S]{0,40}\b(getInstance|instance|get_instance)\s*\(/i.test(c),
      failHint: 'Expose a static accessor method like `getInstance()` (or `get_instance` / `__new__` in Python).',
    },
    {
      label: 'Lazy / guarded initialization check',
      check: (c) => /\bif\s*\(|\bif\s+cls\._|static\s+[A-Z]\w*\s+instance\s*;/.test(c),
      failHint: 'Check whether the instance already exists (`if (!instance)` / `if cls._instance is None`) or use Meyers static local.',
    },
  ],
  factory: [
    {
      label: 'Factory creator class or function',
      check: (c) => /\b(class\s+\w*Factory|def\s+\w*create\w*|create\w*\s*\(|build\w*\s*\()/i.test(c),
      failHint: 'Define a factory class/method responsible for creating product objects.',
    },
    {
      label: 'Abstract product or conditional object selection',
      check: (c) => /\b(interface|abstract|ABC|virtual|switch|match|if\s*\(|if\s+)/.test(c),
      failHint: 'Use a product abstraction (interface/ABC) or conditional selection inside the factory method.',
    },
    {
      label: 'Returns constructed object instance',
      check: (c) => /\breturn\b/.test(c),
      failHint: 'Return the created product instance from your factory method.',
    },
  ],
  'abstract-factory': [
    {
      label: 'Abstract factory contract / base type',
      check: (c) => /\b(interface|abstract|ABC|virtual)\b[\s\S]{0,120}\bFactory\b|\bclass\s+\w*Abstract\w*Factory\b|\bclass\s+\w*Factory\b/i.test(c),
      failHint: 'Declare an abstract factory interface/class defining creation methods for a family of products.',
    },
    {
      label: 'Multiple factory creation methods',
      check: (c) => countKeyword(c, /\b(create|make|build)\w*\s*\(/gi) >= 2,
      failHint: 'Include at least two creation methods (e.g., `createButton()` and `createCheckbox()`) for the product family.',
    },
    {
      label: 'Concrete factory implementation or return',
      check: (c) => /\b(implements|extends|:\s*public|\([A-Z]\w*\)\s*:)/.test(c) || /\breturn\b/.test(c),
      failHint: 'Implement a concrete factory subclass returning matching product objects.',
    },
  ],
  builder: [
    {
      label: 'Builder class definition',
      check: (c) => /\bclass\s+\w*Builder\b/i.test(c),
      failHint: 'Create a dedicated `*Builder` class to construct the object step-by-step.',
    },
    {
      label: 'Fluent setter methods returning self / this',
      check: (c) => /\breturn\s+(this|self|\*this)\b/.test(c),
      failHint: 'Chain configuration methods by returning `this` / `self` / `*this`.',
    },
    {
      label: 'Terminal build() method',
      check: (c) => /\bbuild\s*\(/.test(c) && /\breturn\b/.test(c),
      failHint: 'Finish construction with a `build()` method that returns the assembled object.',
    },
  ],
  strategy: [
    {
      label: 'Strategy abstraction (interface / abstract / ABC / virtual)',
      check: (c) => /\b(interface|abstract|ABC|virtual|Protocol)\b/.test(c) && /\bstrategy\b/i.test(c),
      failHint: 'Define a Strategy interface/abstract class for the swappable algorithm.',
    },
    {
      label: 'Context class holds injected strategy reference',
      check: (c) => countKeyword(c, /\bclass\s+\w+|\binterface\s+\w+/g) >= 2,
      failHint: 'Include both a Strategy type and a concrete strategy or context class using it.',
    },
    {
      label: 'Delegates execution to strategy',
      check: (c) => /\b(this\.|self\.|->)\s*\w*strategy\w*\s*[.(]|\bstrategy\w*\.\w+\s*\(/i.test(c),
      failHint: 'Delegate behavior through the injected strategy reference (e.g., `this.strategy.execute()`).',
    },
  ],
  observer: [
    {
      label: 'Subscriber / listener collection',
      check: (c) => /\b(observers|listeners|subscribers|subs)\b/i.test(c) && /\b(Set|List|Array|vector|\[\]|\{\}|set\(|list\()/i.test(c),
      failHint: 'Maintain a collection of observers/subscribers (e.g., `private observers: Observer[] = []`).',
    },
    {
      label: 'Subscribe / attach method',
      check: (c) => /\b(subscribe|attach|addObserver|register|on)\s*\(/i.test(c),
      failHint: 'Provide a method to register/subscribe observers.',
    },
    {
      label: 'Notify / broadcast loop',
      check: (c) => /\b(notify|emit|publish|broadcast)\w*\s*\(/i.test(c) && /\b(for|forEach|map)\b/.test(c),
      failHint: 'Loop over subscribers in a `notify()` method to invoke their update callbacks.',
    },
  ],
  decorator: [
    {
      label: 'Component abstraction & decorator wrapper class',
      check: (c) => /\bclass\s+\w*Decorator\b/i.test(c) && countKeyword(c, /\b(class|interface|struct)\s+\w+/g) >= 2,
      failHint: 'Define a component interface/base class and a `*Decorator` wrapper implementing/extending it.',
    },
    {
      label: 'Wraps another component instance (composition)',
      check: (c) => /\b(wrapped|inner|component|wrappee|base|source)\b/i.test(c),
      failHint: 'Hold a reference to the wrapped component instance inside the decorator.',
    },
    {
      label: 'Delegates and enhances call',
      check: (c) => /\b(this\.|self\.|->)\s*(wrapped|inner|component|wrappee|base|source)\s*(\.|->)\w+\s*\(/i.test(c) && /\breturn\b/.test(c),
      failHint: 'Forward the method call to the wrapped component and add behavior before/after it.',
    },
  ],
  adapter: [
    {
      label: 'Adapter class definition',
      check: (c) => /\bclass\s+\w*Adapter\b/i.test(c),
      failHint: 'Define an `*Adapter` class bridging the incompatible interface.',
    },
    {
      label: 'Holds adaptee / legacy reference',
      check: (c) => /\b(adaptee|legacy|service|client|gateway|provider|sdk|wrapped)\b/i.test(c) && countKeyword(c, /\b(class|interface|struct)\s+\w+/g) >= 2,
      failHint: 'Compose the incompatible adaptee object inside the Adapter class.',
    },
    {
      label: 'Translates method call and returns result',
      check: (c) => /\breturn\b/.test(c) && /\.\w+\s*\(|->\w+\s*\(/.test(c),
      failHint: 'Delegate and translate the incoming method call to the adaptee API.',
    },
  ],
  facade: [
    {
      label: 'Facade class definition',
      check: (c) => /\bclass\s+\w*Facade\b/i.test(c),
      failHint: 'Create a `*Facade` class providing a simplified high-level entry point.',
    },
    {
      label: 'Coordinates multiple subsystem calls',
      check: (c) => countKeyword(c, /(this\.|self\.|->)\w+\s*(\.|->)\w+\s*\(/g) >= 2 || countKeyword(c, /\.\w+\s*\(/g) >= 3,
      failHint: 'Orchestrate at least two underlying subsystem calls behind a single facade method.',
    },
  ],
  proxy: [
    {
      label: 'Proxy class definition',
      check: (c) => /\bclass\s+\w*Proxy\b/i.test(c),
      failHint: 'Define a `*Proxy` class controlling access to the real subject.',
    },
    {
      label: 'Guards / caches / checks before delegating',
      check: (c) => /\b(if\s*\(|if\s+)/.test(c),
      failHint: 'Include an access check, cache lookup, or lazy initialization guard (`if ...`) inside the proxy.',
    },
    {
      label: 'Delegates to real subject',
      check: (c) => /\b(real|subject|target|service|inner|delegate)\b/i.test(c) && /\.\w+\s*\(|->\w+\s*\(/.test(c),
      failHint: 'Hold and delegate approved calls to the real underlying subject.',
    },
  ],
  command: [
    {
      label: 'Command abstraction / interface',
      check: (c) => /\b(interface|abstract|ABC|virtual|class)\s+\w*Command\b/i.test(c),
      failHint: 'Declare a Command interface or base class representing an encapsulated action.',
    },
    {
      label: 'execute() method',
      check: (c) => /\bexecute\s*\(/i.test(c),
      failHint: 'Implement an `execute()` method on the command.',
    },
    {
      label: 'Receiver call or undo() support',
      check: (c) => /\bundo\s*\(/i.test(c) || countKeyword(c, /\bclass\s+\w+/g) >= 2,
      failHint: 'Include `undo()` support or an invoker/receiver class coordinating command objects.',
    },
  ],
  state: [
    {
      label: 'State abstraction / interface',
      check: (c) => /\b(interface|abstract|ABC|virtual|class)\s+\w*State\b/i.test(c),
      failHint: 'Define a State interface/abstract class representing state-specific behavior.',
    },
    {
      label: 'Context holds mutable state reference',
      check: (c) => /\b(this\.|self\.|->)\s*\w*state\w*\b/i.test(c),
      failHint: 'Store the current state object inside the context class.',
    },
    {
      label: 'State transition method or assignment',
      check: (c) => /\b(setState|set_state|transition)\s*\(/i.test(c) || /\b(this|self|ctx|context)(\.|->)\w*state\w*\s*=/i.test(c),
      failHint: 'Transition context state cleanly (`setState(...)` or reassigning `this.state` / `ctx.state`).',
    },
  ],
  'template-method': [
    {
      label: 'Abstract base class with skeleton method',
      check: (c) => /\b(abstract|ABC|virtual)\b/.test(c),
      failHint: 'Define an abstract base class containing the fixed algorithm skeleton.',
    },
    {
      label: 'Calls multiple step methods in sequence',
      check: (c) => countKeyword(c, /(this\.|self\.|->)\w+\s*\(/g) >= 2,
      failHint: 'Call at least two overridable step hooks inside the template method.',
    },
    {
      label: 'Hook / abstract step definition',
      check: (c) => countKeyword(c, /\b(def|protected|abstract|virtual|public)\b/g) >= 3,
      failHint: 'Declare protected/abstract steps for subclasses to customize.',
    },
  ],
  'chain-of-responsibility': [
    {
      label: 'Handler class / interface',
      check: (c) => /\b(class|interface|abstract)\s+\w*Handler\b/i.test(c),
      failHint: 'Define a Handler base class or interface for nodes in the chain.',
    },
    {
      label: 'Link to next handler (setNext / next)',
      check: (c) => /\bnext\b/i.test(c) && (/\bsetNext\s*\(|\bset_next\s*\(|\bthis\.next\s*=|\bself\._?next\s*=/.test(c)),
      failHint: 'Store a `next` handler reference and expose `setNext()` (or `set_next()`) to chain handlers.',
    },
    {
      label: 'Conditional pass-through forwarding',
      check: (c) => /\b(if\s*\(|if\s+)/.test(c) && /\bhandle\w*\s*\(/i.test(c),
      failHint: 'Check whether the current handler handles the request or forwards it to `next.handle(...)`.',
    },
  ],
};

export function checkPatternSolution(
  pattern: DesignPatternRecord,
  rawCode: string,
  language: CodeLanguage
): PatternCheckResult {
  const code = (rawCode || '').trim();
  const diagnostics: string[] = [];
  const checks: PatternCheckItem[] = [];

  if (code.length < 40) {
    return {
      passed: false,
      status: 'failed',
      score: 0,
      passedCount: 0,
      totalCount: 1,
      language,
      patternSlug: pattern.slug,
      patternName: pattern.name,
      checks: [{
        id: 'min-length',
        label: 'Complete implementation provided',
        passed: false,
        detail: `Too short (${code.length} chars). Write a real ${language} implementation of the ${pattern.name} pattern.`,
      }],
      diagnostics: ['Plain keywords, empty snippets, or short fragments are rejected.'],
      summary: 'Submission rejected — write a complete pattern implementation with classes and methods.',
      securityNotice: 'Safe Static & Structural Verifier: code is analyzed without executing untrusted code on the server.',
    };
  }

  const cleaned = stripCommentsAndStrings(code, language);

  // Reject pure comment / string-literal spoofing
  if (cleaned.replace(/\s+/g, '').length < 30) {
    return {
      passed: false,
      status: 'failed',
      score: 0,
      passedCount: 0,
      totalCount: 1,
      language,
      patternSlug: pattern.slug,
      patternName: pattern.name,
      checks: [{
        id: 'no-comment-spoof',
        label: 'Actual executable code (not comments or strings)',
        passed: false,
        detail: 'After stripping comments and string literals, almost no real code remains.',
      }],
      diagnostics: ['Comments and string literals are ignored by the checker.'],
      summary: 'Failed — comments or quoted text do not count as an implementation.',
      securityNotice: 'Safe Static & Structural Verifier: code is analyzed without executing untrusted code on the server.',
    };
  }

  // 1. Balanced delimiters / basic syntax
  const syntaxErr = checkBalancedDelimiters(cleaned, language);
  checks.push({
    id: 'syntax-balance',
    label: 'Valid syntax delimiters (balanced brackets/parens)',
    passed: !syntaxErr,
    detail: syntaxErr || 'All delimiters are balanced cleanly.',
  });
  if (syntaxErr) diagnostics.push(syntaxErr);

  // 2. Class / interface declaration
  const clsOk = hasClassDecl(cleaned, language);
  checks.push({
    id: 'class-decl',
    label: `Declares class/interface structure (${language})`,
    passed: clsOk,
    detail: clsOk ? 'Structured type declaration found.' : `No valid ${language} class/interface declaration detected.`,
  });

  // 3. Method / function declaration
  const methOk = hasMethodDecl(cleaned, language);
  checks.push({
    id: 'method-decl',
    label: 'Defines methods/functions with parameter list',
    passed: methOk,
    detail: methOk ? 'Method signature(s) found.' : `No valid ${language} method signature detected.`,
  });

  // 4. Non-empty implementation body
  const bodyOk = hasBodyContent(cleaned, language);
  checks.push({
    id: 'body-content',
    label: 'Contains non-trivial implementation body',
    passed: bodyOk,
    detail: bodyOk ? 'Implementation body verified.' : 'Class/method body appears empty or malformed.',
  });

  // 5. Security check (flag unsafe execution calls)
  const hasUnsafe = /\b(eval|exec)\s*\(|child_process|os\.system|Runtime\.getRuntime|system\s*\(/.test(cleaned);
  if (hasUnsafe) {
    diagnostics.push('Unsafe dynamic execution call detected — remove eval/system/exec calls.');
    checks.push({
      id: 'safety',
      label: 'No unsafe system/eval calls',
      passed: false,
      detail: 'Remove unsafe dynamic code execution calls.',
    });
  }

  // 6. Pattern-specific structural rules
  const rules = PATTERN_RULES[pattern.slug] || [];
  rules.forEach((rule, idx) => {
    const ok = rule.check(cleaned, language);
    checks.push({
      id: `pattern-${idx + 1}`,
      label: rule.label,
      passed: ok,
      detail: ok ? 'Verified in code structure.' : rule.failHint,
    });
  });

  // 7. Key identifier check strictly on cleaned code (skip literal "Template" name requirement for template-method)
  const expectedSymbols = pattern.slug === 'template-method' ? [] : (pattern.practiceExercise?.expectedSymbols || []);
  if (expectedSymbols.length > 0) {
    const missing = expectedSymbols.filter((sym) => {
      const escaped = sym.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return !hasIdentifier(cleaned, new RegExp(`\\b\\w*${escaped}\\w*\\b`, 'i'));
    });
    const symOk = missing.length === 0;
    checks.push({
      id: 'expected-symbols',
      label: `References core ${pattern.name} symbol(s): ${expectedSymbols.join(', ')}`,
      passed: symOk,
      detail: symOk ? 'All expected symbols present in code.' : `Missing in code (comments ignored): ${missing.join(', ')}`,
    });
  }

  // Prevent false pass when syntax/class/method fails even if other checks accidentally matched
  const passedCount = checks.filter((c) => c.passed).length;
  const totalCount = checks.length;
  const rawScore = Math.round((passedCount / Math.max(1, totalCount)) * 100);
  const fatalFailed = Boolean(syntaxErr) || !clsOk || !methOk || !bodyOk || hasUnsafe;
  const allPassed = passedCount === totalCount && !fatalFailed;
  const score = fatalFailed ? Math.min(rawScore, 45) : rawScore;

  return {
    passed: allPassed,
    status: allPassed ? 'passed' : score >= 50 && !fatalFailed ? 'partial' : 'failed',
    score,
    passedCount,
    totalCount,
    language,
    patternSlug: pattern.slug,
    patternName: pattern.name,
    checks,
    diagnostics,
    summary: allPassed
      ? `Passed all ${totalCount}/${totalCount} structural checks for ${pattern.name} (${language})!`
      : fatalFailed
      ? `Failed (${passedCount}/${totalCount}) — fix syntax/structure issues before the ${pattern.name} checks can pass.`
      : `Needs revision (${passedCount}/${totalCount} checks passed). Address the failed items below.`,
    securityNotice: 'Safe Static & Structural Verifier: checks syntax balance, OOP boundaries, and GoF pattern structure without executing untrusted code.',
  };
}
