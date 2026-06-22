import type { SimState } from "./git-simulator";
import { reachableRoots } from "./git-simulator";

export type NodeId = "A" | "B" | "C" | "D";

export interface DomainNode {
  id: NodeId;
  title: string;
  subtitle: string;
  description: string;
  commands: string[];
  prereq?: NodeId;
}

export const DOMAIN_NODES: DomainNode[] = [
  {
    id: "A",
    title: "Fluxo Local",
    subtitle: "init · add · commit",
    description: "Iniciar um repositório, preparar arquivos e registrar versões localmente.",
    commands: ["git init", "git add", "git commit", "git status", "git log"],
  },
  {
    id: "B",
    title: "Fluxo Remoto",
    subtitle: "clone · push · pull",
    description: "Sincronizar o repositório local com um repositório remoto.",
    commands: ["git clone", "git push", "git pull", "git remote"],
    prereq: "A",
  },
  {
    id: "C",
    title: "Ramificação",
    subtitle: "branch · checkout",
    description: "Criar e alternar entre linhas de desenvolvimento paralelas.",
    commands: ["git branch", "git checkout", "git switch"],
    prereq: "B",
  },
  {
    id: "D",
    title: "Mesclagem e Conflitos",
    subtitle: "merge · resolução",
    description: "Combinar branches e resolver conflitos manualmente.",
    commands: ["git merge", "git diff", "--allow-unrelated-histories"],
    prereq: "C",
  },
];

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  answer: number;
  rationale: string;
}

export interface PracticalChallenge {
  id: string;
  brief: string;
  scenario: string;
  /** Pistas progressivas, da mais abstrata à mais óbvia. */
  hints: string[];
  /** Penalidade fixa por cartão revelado (em pontos de proficiência prática). */
  hintPenalty: number;
  /** Cenário pré-configurado para o simulador (estado inicial). */
  setup?: "unrelated-histories" | "feature-ready";
  /** Predicado que valida o resultado pelo estado final. */
  validate: (state: SimState, executed: string[]) => boolean;
  /** Etiqueta de dificuldade. */
  difficulty: "intro" | "padrão" | "desastre";
  /** Ganho de proficiência base ao resolver sem dicas. */
  reward: number;
}

export interface CommandExample {
  command: string;
  output?: string;
  comment?: string;
}

export interface LessonSection {
  id: string;
  title: string;
  summary: string;
  body: string[];
  examples: CommandExample[];
  analogy?: string;
}

export interface NodeLesson {
  intro: string;
  objectives: string[];
  sections: LessonSection[];
  takeaway: string;
}

export interface NodeContent {
  lesson: NodeLesson;
  quiz: QuizQuestion[];
  practicals: PracticalChallenge[];
}

const A_LESSON: NodeLesson = {
  intro:
    "O fluxo local é a base de tudo no Git. Antes de colaborar ou enviar código para um servidor, você precisa entender como o Git registra mudanças no seu próprio computador através de três áreas: o diretório de trabalho, a staging area e o repositório local.",
  objectives: [
    "Reconhecer as três áreas do Git: working directory, staging e repositório.",
    "Inicializar um repositório do zero com git init.",
    "Preparar arquivos com git add e registrar versões com git commit.",
    "Inspecionar o estado atual com git status e o histórico com git log.",
  ],
  sections: [
    {
      id: "A-L1",
      title: "git init — começar um repositório",
      summary: "Transforma um diretório comum em um repositório Git criando a pasta oculta .git.",
      body: [
        "Quando você roda git init, o Git cria a pasta .git contendo toda a estrutura interna (objetos, refs, HEAD). A partir desse momento, o Git passa a observar mudanças nos arquivos do diretório.",
        "Você só precisa rodar git init uma vez por projeto. Repetir o comando não apaga histórico, mas também não é necessário.",
      ],
      examples: [
        { command: "git init", output: "Initialized empty Git repository in /meu-projeto/.git/" },
        { command: "git status", output: "On branch main\nNo commits yet" },
      ],
      analogy: "Pense no git init como abrir um caderno novo: a partir daí, tudo que você anotar pode ser versionado.",
    },
    {
      id: "A-L2",
      title: "git add — preparar mudanças",
      summary: "Move arquivos do diretório de trabalho para a staging area.",
      body: [
        "O Git separa 'o que mudou' de 'o que será salvo'. Isso permite montar commits limpos, incluindo só as mudanças relacionadas.",
        "Use git add <arquivo> para um arquivo específico, ou git add . para incluir tudo.",
      ],
      examples: [
        { command: "git add README.md" },
        { command: "git add ." },
      ],
      analogy: "É como colocar fotos em um envelope antes de selá-lo: você escolhe o que entra antes de fechar.",
    },
    {
      id: "A-L3",
      title: "git commit — registrar uma versão",
      summary: "Cria um snapshot permanente dos arquivos da staging, com uma mensagem.",
      body: [
        "Cada commit recebe um SHA único e fica gravado no histórico.",
        'Use git commit -m "mensagem" para escrever a mensagem direto.',
      ],
      examples: [
        { command: 'git commit -m "Adiciona README inicial"', output: "[main a1b2c3d] Adiciona README inicial" },
      ],
      analogy: "O commit é o 'salvar' do Git — mas que nunca sobrescreve: acumula versões.",
    },
  ],
  takeaway:
    "O ciclo local é sempre: edite arquivos → git add → git commit. git status e git log são suas lentes.",
};

const B_LESSON: NodeLesson = {
  intro:
    "O Git foi desenhado para colaboração distribuída. O fluxo remoto conecta seu repositório local a um repositório hospedado em um servidor (GitHub, GitLab) para que o time compartilhe commits.",
  objectives: [
    "Clonar um repositório existente.",
    "Configurar e inspecionar repositórios remotos.",
    "Sincronizar mudanças com git pull e git push.",
  ],
  sections: [
    {
      id: "B-L1",
      title: "git clone — baixar um repositório remoto",
      summary: "Cria uma cópia local completa de um repositório remoto.",
      body: ["git clone <url> baixa e configura o remoto chamado origin."],
      examples: [{ command: "git clone https://github.com/usuario/projeto.git" }],
    },
    {
      id: "B-L2",
      title: "git pull — trazer mudanças",
      summary: "Baixa commits do remoto e integra à branch atual (fetch + merge).",
      body: ["Sempre faça pull antes de começar e antes do push para evitar divergências."],
      examples: [{ command: "git pull", output: "Fast-forward\n README.md | 2 +-" }],
    },
    {
      id: "B-L3",
      title: "git push — enviar seus commits",
      summary: "Publica commits locais no remoto.",
      body: ["Se o remoto está à frente, o push é rejeitado — faça pull antes."],
      examples: [
        { command: "git push", output: "! [rejected]   main -> main (fetch first)", comment: "Falha típica" },
      ],
    },
  ],
  takeaway: "Regra de ouro: pull antes de começar, pull antes de push.",
};

const C_LESSON: NodeLesson = {
  intro:
    "Branches são linhas paralelas de desenvolvimento. Permitem trabalhar em features, bugs ou experimentos sem afetar o código principal.",
  objectives: [
    "Criar e listar branches.",
    "Alternar entre branches.",
    "Entender o que é o HEAD.",
  ],
  sections: [
    {
      id: "C-L1",
      title: "git branch — criar e listar",
      summary: "Cria uma branch a partir do HEAD atual ou lista as existentes.",
      body: ["git branch <nome> cria mas NÃO alterna. Use checkout/switch para entrar."],
      examples: [{ command: "git branch feature" }],
    },
    {
      id: "C-L2",
      title: "git checkout — alternar",
      summary: "Move o HEAD para outra branch.",
      body: ["git checkout -b <nome> cria e entra na mesma jogada."],
      examples: [{ command: "git checkout feature", output: "Switched to branch 'feature'" }],
    },
  ],
  takeaway: "Uma branch por tarefa. Isole o trabalho.",
};

const D_LESSON: NodeLesson = {
  intro:
    "Mesclar é combinar o trabalho de duas branches. Quando o Git encontra ancestral comum, faz o merge automaticamente. Sem ancestral comum (repositórios independentes) você precisa autorizar explicitamente.",
  objectives: [
    "Executar um merge entre branches.",
    "Reconhecer e resolver um conflito.",
    "Lidar com históricos independentes usando --allow-unrelated-histories.",
  ],
  sections: [
    {
      id: "D-L1",
      title: "git merge — integrar branches",
      summary: "Aplica os commits de outra branch na atual.",
      body: ["Estando na branch destino, rode git merge <origem>."],
      examples: [{ command: "git merge feature", output: "Fast-forward" }],
    },
    {
      id: "D-L2",
      title: "Históricos não relacionados",
      summary: "Dois repositórios criados separadamente não têm ancestral comum.",
      body: [
        "Por padrão o Git recusa unir essas histórias para evitar acidentes.",
        "Quando a fusão é intencional (unificar dois projetos), use a flag --allow-unrelated-histories.",
      ],
      examples: [
        {
          command: "git merge foreign-main",
          output: "fatal: refusing to merge unrelated histories",
        },
        { command: "git merge foreign-main --allow-unrelated-histories", output: "Merge made by the 'ort' strategy." },
      ],
      analogy: "É como costurar duas árvores genealógicas em uma só — o Git pede confirmação porque é irreversível.",
    },
  ],
  takeaway:
    "Merge automático cobre 90% dos casos. Conflitos e históricos independentes exigem decisão humana e flags explícitas.",
};

export const NODE_CONTENT: Record<NodeId, NodeContent> = {
  A: {
    lesson: A_LESSON,
    quiz: [
      { id: "A1", prompt: "Qual comando inicializa um novo repositório Git?", options: ["git start", "git init", "git new", "git create"], answer: 1, rationale: "git init cria a estrutura .git." },
      { id: "A2", prompt: "Qual comando move arquivos para a staging area?", options: ["git commit", "git push", "git add", "git stage --all"], answer: 2, rationale: "git add prepara as alterações." },
      { id: "A3", prompt: "Como visualizar o histórico de commits?", options: ["git history", "git log", "git status", "git show --all"], answer: 1, rationale: "git log lista em ordem cronológica reversa." },
    ],
    practicals: [
      {
        id: "A-P1",
        difficulty: "intro",
        brief: "Primeiro commit",
        scenario:
          'Você está em um diretório vazio. Inicialize um repositório, prepare todos os arquivos e crie um commit qualquer.',
        hints: [
          "Existe uma ordem: criar o repositório vem antes de qualquer outra coisa.",
          "Você precisa preparar os arquivos antes de salvá-los.",
          "Toda mensagem de commit é passada com -m \"...\".",
          'Sequência: git init → git add . → git commit -m "primeiro"',
        ],
        hintPenalty: 4,
        reward: 20,
        validate: (s) => s.initialized && s.commits.length >= 1,
      },
    ],
  },
  B: {
    lesson: B_LESSON,
    quiz: [
      { id: "B1", prompt: "Qual comando envia commits locais para o remoto?", options: ["git send", "git upload", "git push", "git remote add"], answer: 2, rationale: "git push publica commits." },
      { id: "B2", prompt: "Como baixar um repositório remoto pela primeira vez?", options: ["git pull", "git fetch", "git clone", "git init --remote"], answer: 2, rationale: "git clone cria a cópia inicial." },
    ],
    practicals: [
      {
        id: "B-P1",
        difficulty: "padrão",
        brief: "Sincronizar com o remoto",
        scenario:
          "O time enviou commits novos para o remoto. Integre-os ao seu local e, em seguida, publique seus próprios commits.",
        hints: [
          "Push falhou? Você pode estar tentando enviar sobre commits que ainda não tem localmente.",
          "Um comando puxa do remoto; outro envia. A ordem importa.",
          "Sequência: git pull → git push.",
        ],
        hintPenalty: 5,
        reward: 20,
        validate: (s) => !s.remoteAhead && s.localAhead === 0,
      },
    ],
  },
  C: {
    lesson: C_LESSON,
    quiz: [
      { id: "C1", prompt: "Qual comando cria uma branch chamada feature?", options: ["git branch feature", "git new feature", "git checkout feature", "git make feature"], answer: 0, rationale: "git branch <nome> cria." },
      { id: "C2", prompt: "Como alternar para uma branch existente?", options: ["git move dev", "git checkout dev", "git branch dev", "git switch --new dev"], answer: 1, rationale: "git checkout (ou switch) troca." },
    ],
    practicals: [
      {
        id: "C-P1",
        difficulty: "padrão",
        brief: "Trabalhar em uma feature",
        scenario:
          'Crie uma branch chamada "feature" e mude para ela. O HEAD deve terminar apontando para feature.',
        hints: [
          "Criar uma branch é uma coisa; entrar nela é outra.",
          "Existe uma flag em git checkout que faz as duas coisas de uma vez.",
          'Solução curta: git checkout -b feature. Ou git branch feature → git checkout feature.',
        ],
        hintPenalty: 5,
        reward: 20,
        validate: (s) => s.currentBranch === "feature" && s.branchHeads.feature !== undefined,
      },
    ],
  },
  D: {
    lesson: D_LESSON,
    quiz: [
      { id: "D1", prompt: "Qual comando integra a branch feature na atual?", options: ["git merge feature", "git rebase main", "git pull feature", "git push feature"], answer: 0, rationale: "git merge integra." },
      {
        id: "D2",
        prompt: "Dois repositórios distintos sem ancestral comum. Como uni-los?",
        options: [
          "git merge outro",
          "git merge outro --allow-unrelated-histories",
          "git push --force",
          "git rebase --root",
        ],
        answer: 1,
        rationale: "A flag --allow-unrelated-histories autoriza fundir históricos sem raiz comum.",
      },
    ],
    practicals: [
      {
        id: "D-P1",
        difficulty: "padrão",
        brief: "Mesclar feature na main",
        scenario:
          'Você está na main e a branch "feature" já existe com commits novos. Faça o merge.',
        setup: "feature-ready",
        hints: [
          "Confira em qual branch você está antes de mesclar.",
          "O comando aceita o nome da branch a ser integrada.",
          "Solução: git merge feature.",
        ],
        hintPenalty: 5,
        reward: 20,
        validate: (s) => s.mergedBranches.includes("feature"),
      },
      {
        id: "D-P2",
        difficulty: "desastre",
        brief: "Unificar dois repositórios independentes",
        scenario:
          'Cenário real: dois projetos criados separadamente foram trazidos para o mesmo repositório como branches "main" e "foreign-main". Unifique-os preservando os históricos de ambos.',
        hints: [
          "Verifique se você não está tentando juntar ramificações com históricos que não se conhecem.",
          "O Git, por padrão, recusa esse tipo de fusão para te proteger.",
          "Existe uma flag específica para autorizar a junção quando ela é intencional.",
          "A flag é --allow-unrelated-histories.",
          'Solução completa: git merge foreign-main --allow-unrelated-histories.',
        ],
        hintPenalty: 6,
        reward: 35,
        setup: "unrelated-histories",
        validate: (s) => {
          // precisa ter unido foreign-main E preservado as duas raízes
          if (!s.mergedBranches.includes("foreign-main")) return false;
          const roots = reachableRoots(s);
          return roots.size >= 2;
        },
      },
    ],
  },
};
