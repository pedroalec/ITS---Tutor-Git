/**
 * Simulador de Git para o ITS.
 * Mantém um grafo de commits real (id, pais, branch) para alimentar
 * o visualizador e os predicados de validação dos desafios.
 */

export interface SimCommit {
  id: string;
  message: string;
  parents: string[];
  branch: string;
  /** rótulo opcional ("merge", "root", "foreign") usado pelo grafo */
  tag?: string;
}

export interface SimState {
  initialized: boolean;
  workingFiles: string[];
  staged: string[];
  commits: SimCommit[];
  branchHeads: Record<string, string | null>;
  currentBranch: string;
  head: string | null;
  hasRemote: boolean;
  remoteAhead: boolean;
  localAhead: number;
  mergedBranches: string[];
  /** branches importadas com histórico independente (cenário "desastre"). */
  unrelatedRoots: string[];
}

export function initialState(): SimState {
  return {
    initialized: false,
    workingFiles: ["README.md", "index.js"],
    staged: [],
    commits: [],
    branchHeads: { main: null },
    currentBranch: "main",
    head: null,
    hasRemote: true,
    remoteAhead: true,
    localAhead: 0,
    mergedBranches: [],
    unrelatedRoots: [],
  };
}

export interface CommandResult {
  output: string;
  error?: boolean;
  bug?: string;
  state: SimState;
}

export function normalizeCommand(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

function shortHash() {
  return Math.random().toString(16).slice(2, 9);
}

function addCommit(
  s: SimState,
  message: string,
  parents: string[],
  branch: string,
  tag?: string,
): SimCommit {
  const c: SimCommit = { id: shortHash(), message, parents, branch, tag };
  s.commits.push(c);
  s.branchHeads[branch] = c.id;
  s.head = c.id;
  return c;
}

/** Pré-carrega o estado para cenários "desastre". */
export function applyScenario(s: SimState, scenario?: string): SimState {
  if (!scenario) return s;
  if (scenario === "unrelated-histories") {
    s.initialized = true;
    s.workingFiles = ["app.js", "README.md"];
    // histórico principal
    const c1 = addCommit(s, "init projeto principal", [], "main", "root");
    addCommit(s, "feat: home page", [c1.id], "main");
    // histórico estrangeiro
    s.branchHeads["foreign-main"] = null;
    const f1 = addCommit(s, "init projeto legado", [], "foreign-main", "foreign");
    addCommit(s, "feat: módulo de relatórios", [f1.id], "foreign-main", "foreign");
    s.unrelatedRoots = ["main", "foreign-main"];
    // voltar HEAD para main
    s.currentBranch = "main";
    s.head = s.branchHeads.main;
    s.workingFiles = [];
    s.hasRemote = false;
    s.remoteAhead = false;
    s.localAhead = 0;
  }
  if (scenario === "feature-ready") {
    s.initialized = true;
    s.workingFiles = [];
    const c1 = addCommit(s, "init", [], "main", "root");
    addCommit(s, "base do projeto", [c1.id], "main");
    s.branchHeads["feature"] = s.head;
    addCommit(s, "feat: nova tela", [s.head!], "feature");
    s.currentBranch = "main";
    s.head = s.branchHeads.main;
    s.hasRemote = false;
    s.remoteAhead = false;
  }
  if (scenario === "diverged-branches") {
    s.initialized = true;
    s.workingFiles = [];
    const c1 = addCommit(s, "init", [], "main", "root");
    const c2 = addCommit(s, "feat: base compartilhada", [c1.id], "main");
    s.branchHeads["feature"] = c2.id;
    s.currentBranch = "feature";
    s.head = s.branchHeads.feature;
    addCommit(s, "feat: trabalho na feature", [c2.id], "feature");
    s.currentBranch = "main";
    s.head = s.branchHeads.main;
    addCommit(s, "fix: ajuste na main", [c2.id], "main");
    s.hasRemote = false;
    s.remoteAhead = false;
    s.localAhead = 0;
  }
  if (scenario === "remote-collab") {
    s.initialized = true;
    s.workingFiles = ["README.md", "CHANGELOG.md"];
    const c1 = addCommit(s, "chore: bootstrap do projeto", [], "main", "root");
    addCommit(s, "docs: descreve o fluxo inicial", [c1.id], "main");
    s.currentBranch = "main";
    s.head = s.branchHeads.main;
    s.hasRemote = true;
    s.remoteAhead = true;
    s.localAhead = 0;
  }
  return s;
}

export function runCommand(raw: string, prev: SimState): CommandResult {
  const cmd = normalizeCommand(raw);
  const s: SimState = structuredClone(prev);
  if (!cmd) return { output: "", state: s };

  if (!cmd.startsWith("git")) {
    return {
      output: `command not found: ${cmd.split(" ")[0]}`,
      error: true,
      bug: "not-git",
      state: s,
    };
  }

  const parts = cmd.split(" ");
  const sub = parts[1];

  switch (sub) {
    case "init": {
      if (s.initialized) return { output: "Reinitialized existing Git repository in .git/", state: s };
      s.initialized = true;
      return { output: "Initialized empty Git repository in .git/", state: s };
    }

    case "status": {
      if (!s.initialized)
        return {
          output: "fatal: not a git repository (or any of the parent directories): .git",
          error: true,
          bug: "no-repo",
          state: s,
        };
      const lines: string[] = [`On branch ${s.currentBranch}`];
      if (s.staged.length)
        lines.push("Changes to be committed:", ...s.staged.map((f) => `\tnew file:   ${f}`));
      const untracked = s.workingFiles.filter((f) => !s.staged.includes(f));
      if (untracked.length) lines.push("Untracked files:", ...untracked.map((f) => `\t${f}`));
      if (!s.staged.length && !untracked.length) lines.push("nothing to commit, working tree clean");
      return { output: lines.join("\n"), state: s };
    }

    case "add": {
      if (!s.initialized)
        return { output: "fatal: not a git repository", error: true, bug: "no-repo", state: s };
      const target = parts[2];
      if (!target)
        return {
          output: "Nothing specified, nothing added.\nhint: Maybe you wanted to say 'git add .'?",
          error: true,
          bug: "add-empty",
          state: s,
        };
      if (target === "." || target === "-A" || target === "--all") {
        s.staged = [...new Set([...s.staged, ...s.workingFiles])];
      } else {
        if (!s.workingFiles.includes(target))
          return {
            output: `fatal: pathspec '${target}' did not match any files`,
            error: true,
            bug: "add-missing",
            state: s,
          };
        if (!s.staged.includes(target)) s.staged.push(target);
      }
      return { output: "", state: s };
    }

    case "commit": {
      if (!s.initialized)
        return { output: "fatal: not a git repository", error: true, bug: "no-repo", state: s };
      const mIdx = parts.indexOf("-m");
      if (mIdx === -1)
        return {
          output: 'hint: please use -m "message" to provide a commit message',
          error: true,
          bug: "commit-no-message",
          state: s,
        };
      if (s.staged.length === 0)
        return {
          output: `On branch ${s.currentBranch}\nnothing to commit, working tree clean\n(use "git add" to track files)`,
          error: true,
          bug: "commit-empty-stage",
          state: s,
        };
      const message = cmd.match(/-m\s+["'](.+?)["']/)?.[1] ?? "commit";
      const parents = s.head ? [s.head] : [];
      const c = addCommit(s, message, parents, s.currentBranch);
      const filesCount = s.staged.length;
      s.workingFiles = s.workingFiles.filter((f) => !s.staged.includes(f));
      s.staged = [];
      s.localAhead += 1;
      return {
        output: `[${s.currentBranch} ${c.id}] ${message}\n ${filesCount} file(s) changed`,
        state: s,
      };
    }

    case "log": {
      if (!s.commits.length)
        return {
          output: "fatal: your current branch does not have any commits yet",
          error: true,
          state: s,
        };
      return {
        output: s.commits
          .slice()
          .reverse()
          .map((c, i) => `commit ${c.id}${i === 0 ? " (HEAD)" : ""}\n    ${c.message}`)
          .join("\n\n"),
        state: s,
      };
    }

    case "clone": {
      return {
        output: `Cloning into '${parts[2] ?? "repo"}'...\nremote: Counting objects: done.\nReceiving objects: 100%`,
        state: s,
      };
    }

    case "pull": {
      if (!s.hasRemote) return { output: "fatal: no remote configured", error: true, state: s };
      if (!s.remoteAhead) return { output: "Already up to date.", state: s };
      s.remoteAhead = false;
      // simula um commit vindo do remoto
      const parents = s.head ? [s.head] : [];
      addCommit(s, "remote: update from team", parents, s.currentBranch, "remote");
      return { output: "Updating a1b2c3..d4e5f6\nFast-forward\n 2 files changed", state: s };
    }

    case "push": {
      if (!s.hasRemote) return { output: "fatal: no remote configured", error: true, state: s };
      if (s.remoteAhead)
        return {
          output:
            "! [rejected] main -> main (fetch first)\nhint: Updates were rejected because the remote contains work that you do not have locally.\nhint: integrate the remote changes (e.g. 'git pull')",
          error: true,
          bug: "push-needs-pull",
          state: s,
        };
      if (s.localAhead === 0) return { output: "Everything up-to-date", state: s };
      const n = s.localAhead;
      s.localAhead = 0;
      return {
        output: `To origin/${s.currentBranch}\n   a1b2c3..d4e5f6  ${s.currentBranch} -> ${s.currentBranch} (${n} commit${n > 1 ? "s" : ""})`,
        state: s,
      };
    }

    case "remote": {
      // git remote add origin <url>
      if (parts[2] === "add") {
        const name = parts[3];
        if (!name) return { output: "usage: git remote add <name> <url>", error: true, state: s };
        s.hasRemote = true;
        return { output: "", state: s };
      }
      // git remote -v
      const list = s.hasRemote ? "origin\tlocal (fetch)\norigin\tlocal (push)" : "";
      return { output: list, state: s };
    }

    case "fetch": {
      // Em cenário desastre, simula trazer a branch foreign-main (já injetada pelo setup).
      const target = parts[2];
      if (target && s.branchHeads[target] !== undefined) {
        return { output: `From origin\n * [new branch] ${target} -> ${target}`, state: s };
      }
      return { output: "Fetching origin", state: s };
    }

    case "branch": {
      const name = parts[2];
      if (!name) {
        const list = Object.keys(s.branchHeads)
          .map((b) => (b === s.currentBranch ? `* ${b}` : `  ${b}`))
          .join("\n");
        return { output: list, state: s };
      }
      if (s.branchHeads[name] !== undefined)
        return { output: `fatal: a branch named '${name}' already exists`, error: true, state: s };
      s.branchHeads[name] = s.head;
      return { output: "", state: s };
    }

    case "checkout":
    case "switch": {
      const createFlag = parts.includes("-b") || parts.includes("-c");
      const branchName = createFlag
        ? parts[parts.indexOf(parts.includes("-b") ? "-b" : "-c") + 1]
        : parts[2];
      if (!branchName) return { output: "error: branch name required", error: true, state: s };
      if (createFlag) {
        if (s.branchHeads[branchName] !== undefined)
          return { output: `fatal: branch '${branchName}' already exists`, error: true, state: s };
        s.branchHeads[branchName] = s.head;
      }
      if (s.branchHeads[branchName] === undefined)
        return {
          output: `error: pathspec '${branchName}' did not match any file(s) known to git`,
          error: true,
          bug: "checkout-missing-branch",
          state: s,
        };
      s.currentBranch = branchName;
      s.head = s.branchHeads[branchName];
      return {
        output: `Switched to ${createFlag ? "a new " : ""}branch '${branchName}'`,
        state: s,
      };
    }

    case "merge": {
      const allowUnrelated = parts.includes("--allow-unrelated-histories");
      const args = parts.slice(2).filter((p) => !p.startsWith("--"));
      const name = args[0];
      if (!name) return { output: "fatal: No commit specified", error: true, state: s };
      if (s.branchHeads[name] === undefined)
        return { output: `merge: ${name} - not something we can merge`, error: true, state: s };
      if (s.mergedBranches.includes(name)) return { output: "Already up to date.", state: s };

      // verifica histórias independentes
      const otherHead = s.branchHeads[name]!;
      const sharedRoot = sharesRoot(s, s.head, otherHead);
      if (!sharedRoot && !allowUnrelated) {
        return {
          output:
            "fatal: refusing to merge unrelated histories\nhint: use --allow-unrelated-histories to override",
          error: true,
          bug: "unrelated-histories",
          state: s,
        };
      }

      if (sharedRoot && isAncestor(s, s.head, otherHead)) {
        s.branchHeads[s.currentBranch] = otherHead;
        s.head = otherHead;
        s.mergedBranches.push(name);
        return {
          output: `Updating ${shortRef(prev.head)}..${shortRef(otherHead)}\nFast-forward`,
          state: s,
        };
      }

      const parents = [s.head, otherHead].filter(Boolean) as string[];
      const msg = `Merge branch '${name}' into ${s.currentBranch}`;
      addCommit(s, msg, parents, s.currentBranch, "merge");
      s.mergedBranches.push(name);
      s.localAhead += 1;
      return {
        output: sharedRoot
          ? `Merge made by the 'ort' strategy.\n ${parents.length} parents`
          : `Merge made by the 'ort' strategy (unrelated histories).\n ${parents.length} parents`,
        state: s,
      };
    }

    case "diff": {
      return { output: "diff --git a/index.js b/index.js\n@@ -1 +1 @@\n-old\n+new", state: s };
    }

    case "help":
    case "--help": {
      return {
        output:
          "Comandos: init, status, add, commit, log, clone, pull, push, fetch, remote, branch, checkout, switch, merge, diff",
        state: s,
      };
    }

    default:
      return {
        output: `git: '${sub ?? ""}' is not a git command. See 'git help'.`,
        error: true,
        bug: "unknown-subcommand",
        state: s,
      };
  }
}

function isAncestor(
  s: SimState,
  ancestor: string | null,
  descendant: string | null,
): boolean {
  if (!ancestor || !descendant) return false;
  if (ancestor === descendant) return true;

  const stack = [descendant];
  const seen = new Set<string>();

  while (stack.length) {
    const current = stack.pop()!;
    if (seen.has(current)) continue;
    seen.add(current);
    if (current === ancestor) return true;
    const commit = s.commits.find((item) => item.id === current);
    if (!commit) continue;
    stack.push(...commit.parents);
  }

  return false;
}

function shortRef(ref: string | null) {
  return ref ? ref.slice(0, 7) : "0000000";
}

/** true se os dois commits compartilham alguma raiz no grafo. */
function sharesRoot(s: SimState, a: string | null, b: string | null): boolean {
  if (!a || !b) return true;
  const rootsA = collectRoots(s, a);
  const rootsB = collectRoots(s, b);
  for (const r of rootsA) if (rootsB.has(r)) return true;
  return false;
}

function collectRoots(s: SimState, id: string): Set<string> {
  const seen = new Set<string>();
  const roots = new Set<string>();
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop()!;
    if (seen.has(cur)) continue;
    seen.add(cur);
    const c = s.commits.find((x) => x.id === cur);
    if (!c) continue;
    if (c.parents.length === 0) roots.add(c.id);
    else stack.push(...c.parents);
  }
  return roots;
}

/** retorna todas as raízes acessíveis pelo HEAD atual + branches mescladas. */
export function reachableRoots(s: SimState): Set<string> {
  const seeds: string[] = [];
  if (s.head) seeds.push(s.head);
  for (const b of s.mergedBranches) {
    const h = s.branchHeads[b];
    if (h) seeds.push(h);
  }
  const out = new Set<string>();
  for (const seed of seeds) collectRoots(s, seed).forEach((r) => out.add(r));
  return out;
}

export const BUG_INTERVENTIONS: Record<string, string> = {
  "no-repo":
    "Você ainda não inicializou um repositório. Rode `git init` para criar a estrutura .git antes de qualquer outro comando.",
  "add-empty":
    "`git add` sem alvo não faz nada. Use `git add <arquivo>` ou `git add .` para preparar todas as mudanças.",
  "commit-empty-stage":
    "A staging area está vazia. Para commitar é preciso primeiro `git add` os arquivos que devem entrar no commit.",
  "commit-no-message": 'Todo commit precisa de uma mensagem. Use a flag `-m "sua mensagem"`.',
  "push-needs-pull":
    "O remoto possui commits que você não tem localmente. Faça `git pull` antes de tentar `git push` novamente.",
  "checkout-missing-branch":
    "Essa branch não existe. Crie-a primeiro com `git branch <nome>` ou use `git checkout -b <nome>`.",
  "unrelated-histories":
    "As duas branches não compartilham nenhum ancestral comum. Para forçar a junção use `git merge <branch> --allow-unrelated-histories`.",
  "unknown-subcommand":
    "Esse não é um subcomando Git válido. Digite `git help` para ver os comandos disponíveis.",
  "not-git": "Neste ambiente só comandos `git ...` são suportados.",
  "add-missing": "O arquivo informado não existe no diretório de trabalho.",
};
