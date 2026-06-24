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
  difficulty: "fácil" | "médio" | "difícil";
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
  setup?:
    | "unrelated-histories"
    | "feature-ready"
    | "diverged-branches"
    | "remote-collab";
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
    "O fluxo local é a base de tudo no Git. Antes de colaborar, você precisa entender como o Git enxerga arquivos, separa mudanças entre working tree, staging e histórico, e armazena snapshots dentro da pasta .git.",
  objectives: [
    "Reconhecer as três áreas do Git: working directory, staging e repositório.",
    "Inicializar um repositório do zero com git init.",
    "Preparar arquivos com git add e registrar versões com git commit.",
    "Inspecionar o estado atual com git status e o histórico com git log.",
    "Entender o papel de HEAD, refs e objetos no funcionamento básico do Git.",
    "Escrever mensagens de commit mais úteis, incluindo noções de Conventional Commits.",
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
        "Um commit aponta para um snapshot da árvore de arquivos e para o(s) commit(s) pai(s). Por isso o histórico forma um grafo, não apenas uma lista linear.",
      ],
      examples: [
        { command: 'git commit -m "Adiciona README inicial"', output: "[main a1b2c3d] Adiciona README inicial" },
      ],
      analogy: "O commit é o 'salvar' do Git — mas que nunca sobrescreve: acumula versões.",
    },
    {
      id: "A-L4",
      title: "git status e git log — inspecionar estado e histórico",
      summary: "Mostram o que está acontecendo agora e o que já foi registrado no repositório.",
      body: [
        "git status ajuda a entender em que etapa do fluxo você está: quais arquivos foram modificados, quais estão na staging e se há commits pendentes.",
        "git log mostra o histórico de commits já gravados. É com ele que você revisa versões anteriores, mensagens e a ordem em que o projeto evoluiu.",
        "No fluxo local, status e log funcionam como lentes: um olha o presente do repositório, o outro olha o passado.",
      ],
      examples: [
        {
          command: "git status",
          output:
            "On branch main\nChanges to be committed:\n  new file: README.md",
        },
        {
          command: "git log",
          output:
            "commit a1b2c3d\nAuthor: aluno\n\n    Adiciona README inicial",
        },
      ],
      analogy:
        "Pense no git status como um painel de controle e no git log como o caderno de versões já salvas.",
    },
    {
      id: "A-L5",
      title: "O que existe dentro do .git",
      summary: "Objetos, refs e HEAD explicam por que o Git consegue versionar tudo sem duplicar o projeto inteiro.",
      body: [
        "Dentro da pasta `.git`, o Git mantém objetos (commits, trees e blobs), referências para branches e o arquivo `HEAD`, que normalmente aponta para a branch atual.",
        "Quando você cria um commit, o Git não salva apenas 'diferenças mágicas': ele organiza conteúdo e metadados em objetos identificados por hash.",
        "Pensar em HEAD como 'onde estou agora' ajuda muito a entender checkout, branch e merge depois.",
      ],
      examples: [
        { command: "git status", comment: "Ajuda a entender onde o HEAD está operando agora." },
        { command: "git log", comment: "Mostra a sequência de commits alcançada a partir do HEAD." },
      ],
      analogy:
        "HEAD funciona como o marcador de página do livro; as refs são os nomes dos capítulos, e os objetos são as páginas já escritas.",
    },
    {
      id: "A-L6",
      title: "Mensagens de commit, SemVer e Conventional Commits",
      summary: "Commit bom comunica intenção; convenções ajudam humanos e automações a entender mudanças.",
      body: [
        "Uma boa mensagem de commit descreve a intenção da mudança, não só o arquivo alterado. Isso torna revisão, depuração e leitura histórica muito mais rápidas.",
        "Conventional Commits é uma convenção leve em cima da mensagem: formatos como `feat:`, `fix:` e `docs:` ajudam a comunicar tipo de mudança e conversam bem com versionamento semântico.",
        "SemVer organiza versões como `MAJOR.MINOR.PATCH`: quebra compatibilidade aumenta major, nova funcionalidade compatível aumenta minor, correção compatível aumenta patch.",
      ],
      examples: [
        { command: 'git commit -m "feat: adiciona fluxo de autenticação"' },
        { command: 'git commit -m "fix: corrige validação de e-mail"' },
      ],
      analogy:
        "A mensagem do commit é como o título de uma decisão em ata: se estiver vaga, o time perde contexto; se estiver clara, ela vira memória útil.",
    },
  ],
  takeaway:
    "O ciclo local é sempre: edite arquivos → git add → git commit. git status mostra o presente, git log mostra o passado, e o .git guarda a mecânica que torna tudo isso possível.",
};

const B_LESSON: NodeLesson = {
  intro:
    "O Git foi desenhado para colaboração distribuída. O fluxo remoto conecta o histórico local a um servidor, sincroniza referências e exige disciplina para não sobrescrever trabalho do time.",
  objectives: [
    "Clonar um repositório existente.",
    "Configurar e inspecionar repositórios remotos.",
    "Sincronizar mudanças com git pull e git push.",
    "Entender a diferença entre fetch, pull e push.",
    "Reconhecer quando a atualização acontece por fast-forward e quando existe divergência.",
  ],
  sections: [
    {
      id: "B-L1",
      title: "git clone — baixar um repositório remoto",
      summary: "Cria uma cópia local completa de um repositório remoto.",
      body: [
        "git clone <url> baixa objetos, refs e configuração inicial do repositório remoto.",
        "Depois do clone, o Git já cria o remoto padrão chamado `origin` e conecta sua branch local às branches remotas rastreadas.",
      ],
      examples: [{ command: "git clone https://github.com/usuario/projeto.git" }],
    },
    {
      id: "B-L2",
      title: "git remote e git fetch — enxergar o servidor sem integrar ainda",
      summary: "Permitem inspecionar remotos e atualizar referências remotas antes de mexer na branch atual.",
      body: [
        "`git remote -v` mostra para onde seu repositório aponta.",
        "`git fetch` baixa objetos e atualiza referências remotas, mas não altera automaticamente sua branch atual nem seus arquivos.",
        "Esse passo é útil quando você quer entender o que mudou antes de decidir integrar.",
      ],
      examples: [
        { command: "git remote -v", output: "origin\tgit@github.com:org/repo.git (fetch)" },
        { command: "git fetch", output: "From origin\n * [new branch] feature/login -> origin/feature/login" },
      ],
    },
    {
      id: "B-L3",
      title: "git pull — trazer mudanças",
      summary: "Baixa commits do remoto e integra à branch atual (fetch + merge).",
      body: [
        "`git pull` combina `fetch` com integração automática.",
        "Quando sua branch local está simplesmente atrás do remoto, a atualização pode acontecer por fast-forward: o Git só move o ponteiro da branch, sem criar commit de merge.",
        "Sempre faça pull antes de começar e antes do push para reduzir rejeições e surpresas.",
      ],
      examples: [{ command: "git pull", output: "Fast-forward\n README.md | 2 +-" }],
    },
    {
      id: "B-L4",
      title: "git push — enviar seus commits",
      summary: "Publica commits locais no remoto.",
      body: [
        "Push envia para o servidor commits que já existem localmente e ainda não foram publicados.",
        "Se o remoto está à frente, o push costuma ser rejeitado para evitar sobrescrever o histórico alheio.",
        "A disciplina prática é simples: sincronize, revise e só então publique.",
      ],
      examples: [
        { command: "git push", output: "! [rejected]   main -> main (fetch first)", comment: "Falha típica" },
      ],
    },
    {
      id: "B-L5",
      title: "Fast-forward x divergência remota",
      summary: "Nem toda sincronização remota vira merge commit; às vezes só o ponteiro anda.",
      body: [
        "Se seu histórico local é ancestral direto do remoto, um pull pode ser resolvido por fast-forward: o ponteiro local avança até o commit remoto.",
        "Se você e o remoto andaram em direções diferentes, não existe fast-forward simples; aí o Git precisa integrar históricos.",
        "Saber identificar esse cenário ajuda a ler a saída do terminal e entender por que às vezes há merge e às vezes não.",
      ],
      examples: [
        { command: "git pull", output: "Updating 1a2b3c4..9f8e7d6\nFast-forward" },
      ],
      analogy:
        "Fast-forward é como mover um marcador para a próxima página já escrita; divergência é como juntar anotações feitas em dois cadernos em paralelo.",
    },
  ],
  takeaway:
    "Fluxo remoto saudável é: entender para onde o repositório aponta, buscar contexto, integrar mudanças e só então publicar.",
};

const C_LESSON: NodeLesson = {
  intro:
    "Branches são referências móveis para commits. Elas permitem isolar trabalho, mudar contexto rápido e preparar integração sem contaminar a linha principal antes da hora.",
  objectives: [
    "Criar e listar branches.",
    "Alternar entre branches.",
    "Entender o que é o HEAD.",
    "Distinguir criação de branch de troca de branch.",
    "Visualizar branch como ponteiro para commit, não como cópia separada do projeto.",
  ],
  sections: [
    {
      id: "C-L1",
      title: "git branch — criar e listar",
      summary: "Cria uma branch a partir do HEAD atual ou lista as existentes.",
      body: [
        "git branch <nome> cria uma nova referência apontando para o commit onde o HEAD está no momento.",
        "Ela não alterna automaticamente seu contexto de trabalho. Criar e entrar continuam sendo ações distintas, a menos que você use um atalho específico.",
      ],
      examples: [{ command: "git branch feature" }],
    },
    {
      id: "C-L2",
      title: "git checkout — alternar",
      summary: "Move o HEAD para outra branch.",
      body: [
        "Ao fazer checkout, o HEAD passa a apontar para outra referência e o working tree é atualizado para refletir aquele estado.",
        "git checkout -b <nome> cria a branch e já muda para ela, o que reduz uma etapa operacional.",
      ],
      examples: [{ command: "git checkout feature", output: "Switched to branch 'feature'" }],
    },
    {
      id: "C-L3",
      title: "HEAD e ponteiros de branch",
      summary: "HEAD normalmente aponta para a branch atual, e a branch aponta para o commit mais recente daquela linha.",
      body: [
        "Pensar em branch como ponteiro móvel evita a ideia errada de que criar branch duplica todo o repositório.",
        "Quando você commita em uma branch, quem anda é o ponteiro daquela branch; branches irmãs ficam onde estavam até serem atualizadas.",
      ],
      examples: [
        { command: "git branch", output: "* main\n  feature" },
      ],
      analogy:
        "Branch é como um marcador preso a uma página específica do histórico; HEAD diz qual marcador você está segurando agora.",
    },
    {
      id: "C-L4",
      title: "Boas práticas de ramificação",
      summary: "Nome, duração e objetivo da branch influenciam clareza e integração posterior.",
      body: [
        "Branches curtas, com objetivo claro e nomes previsíveis, facilitam revisão e merge.",
        "Evite deixar branches de tarefa viverem muito tempo sem sincronização; quanto mais distantes, maior o custo de integração depois.",
      ],
      examples: [
        { command: "git checkout -b feature/login" },
        { command: "git checkout -b fix/validacao-email" },
      ],
    },
  ],
  takeaway:
    "Branch não é cópia mágica do projeto; é um ponteiro para uma linha de commits. Saber isso simplifica checkout, merge e leitura de histórico.",
};

const D_LESSON: NodeLesson = {
  intro:
    "Mesclar é integrar histórias. Às vezes isso acontece por fast-forward, às vezes gera merge commit, e em cenários extremos exige flags explícitas porque as histórias nem compartilham ancestral.",
  objectives: [
    "Executar um merge entre branches.",
    "Reconhecer e resolver um conflito.",
    "Lidar com históricos independentes usando --allow-unrelated-histories.",
    "Distinguir fast-forward de true merge.",
    "Entender quando um merge commit é criado e por quê.",
  ],
  sections: [
    {
      id: "D-L1",
      title: "git merge — integrar branches",
      summary: "Aplica os commits de outra branch na atual.",
      body: [
        "Estando na branch destino, rode git merge <origem>.",
        "O Git tenta descobrir o melhor ancestral comum entre as histórias e produzir uma integração coerente.",
      ],
      examples: [{ command: "git merge feature", output: "Fast-forward" }],
    },
    {
      id: "D-L2",
      title: "Fast-forward merge",
      summary: "Acontece quando a branch atual está atrás da outra sem ter se desviado dela.",
      body: [
        "Se a branch de destino não criou commits próprios desde o ponto de separação, o Git pode apenas avançar o ponteiro da branch.",
        "Nesse caso não nasce merge commit novo; o histórico continua linear e o resultado é chamado fast-forward.",
      ],
      examples: [{ command: "git merge feature", output: "Updating a1b2c3d..d4e5f6\nFast-forward" }],
      analogy:
        "É como mover um marcador para frente no mesmo trilho, sem precisar construir um novo entroncamento.",
    },
    {
      id: "D-L3",
      title: "True merge e merge commit",
      summary: "Quando as duas branches andaram em paralelo, o Git precisa criar um commit com dois pais.",
      body: [
        "Se cada branch acumulou commits próprios, o Git não consegue apenas mover um ponteiro.",
        "Nesse caso ele cria um merge commit, que preserva os dois históricos como pais do novo commit integrado.",
        "Esse formato deixa explícito no grafo onde as linhas se encontraram.",
      ],
      examples: [{ command: "git merge feature", output: "Merge made by the 'ort' strategy." }],
    },
    {
      id: "D-L4",
      title: "Conflitos e estratégia de integração",
      summary: "Quando o Git não consegue reconciliar mudanças sozinho, a decisão passa para a pessoa desenvolvedora.",
      body: [
        "Conflito não significa falha do Git; significa que o Git detectou ambiguidade e preferiu não decidir sozinho.",
        "Mesmo quando não há conflito manual, entender o tipo de merge ajuda a revisar o histórico com mais consciência.",
      ],
      examples: [
        { command: "git diff", output: "diff --git a/app.js b/app.js" },
      ],
    },
    {
      id: "D-L5",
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
    "Merge não é um único fenômeno: pode ser fast-forward, merge commit ou união excepcional de histórias independentes. Ler o grafo importa.",
};

export const NODE_CONTENT: Record<NodeId, NodeContent> = {
  A: {
    lesson: A_LESSON,
    quiz: [
      { id: "A1", difficulty: "fácil", prompt: "Qual comando inicializa um novo repositório Git?", options: ["git start", "git init", "git new", "git create"], answer: 1, rationale: "git init cria a estrutura .git e transforma a pasta em repositório." },
      { id: "A2", difficulty: "fácil", prompt: "Qual comando move arquivos para a staging area?", options: ["git commit", "git push", "git add", "git stage --all"], answer: 2, rationale: "git add prepara alterações para o próximo commit." },
      { id: "A3", difficulty: "fácil", prompt: "Como visualizar o histórico de commits?", options: ["git history", "git log", "git status", "git show --all"], answer: 1, rationale: "git log percorre o histórico alcançável a partir do HEAD." },
      { id: "A4", difficulty: "médio", prompt: "No fluxo local, o que o git status mostra melhor?", options: ["Só o histórico remoto", "O estado atual entre working tree, staging e branch atual", "Apenas conflitos de merge", "Somente branches existentes"], answer: 1, rationale: "git status é a leitura do presente do repositório: branch atual, arquivos staged e mudanças pendentes." },
      { id: "A5", difficulty: "médio", prompt: "O que o HEAD normalmente representa?", options: ["O último arquivo alterado", "A URL do remoto principal", "A referência para a branch atual", "O diretório de trabalho"], answer: 2, rationale: "Em uso normal, HEAD aponta simbolicamente para a branch atual." },
      { id: "A6", difficulty: "difícil", prompt: "Qual mensagem segue melhor a ideia de Conventional Commits para uma nova funcionalidade?", options: ['git commit -m "mudanças"', 'git commit -m "feat: adiciona autenticação por token"', 'git commit -m "corrige"', 'git commit -m "coisa nova"'], answer: 1, rationale: "Conventional Commits recomenda prefixos como feat, fix e docs para comunicar o tipo de mudança." },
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
      {
        id: "A-P2",
        difficulty: "padrão",
        brief: "Preparar só o README",
        scenario:
          "Você quer criar um commit pequeno e focado. Prepare apenas o arquivo README.md e registre um commit sem incluir index.js.",
        hints: [
          "Você não precisa adicionar tudo de uma vez.",
          "Use `git add` com o nome exato do arquivo que deve entrar no commit.",
          'Sequência possível: `git init` → `git add README.md` → `git commit -m \"docs: ...\"`',
        ],
        hintPenalty: 5,
        reward: 25,
        validate: (s) =>
          s.initialized &&
          s.commits.length >= 1 &&
          !s.workingFiles.includes("README.md") &&
          s.workingFiles.includes("index.js"),
      },
      {
        id: "A-P3",
        difficulty: "desastre",
        brief: "Construir histórico legível",
        scenario:
          "Crie dois commits separados e depois consulte o histórico para verificar se as versões ficaram registradas de forma auditável.",
        hints: [
          "Você vai precisar commitar, preparar de novo e commitar outra vez.",
          "O desafio não termina só com os commits; confira o passado explicitamente.",
          'Pense em algo como: `git init` → `git add .` → `git commit -m \"feat: ...\"` → novo `git add .` → novo `git commit -m \"docs: ...\"` → `git log`.',
        ],
        hintPenalty: 6,
        reward: 35,
        validate: (s, executed) =>
          s.initialized &&
          s.commits.length >= 2 &&
          executed.some((command) => command.startsWith("git log")),
      },
    ],
  },
  B: {
    lesson: B_LESSON,
    quiz: [
      { id: "B1", difficulty: "fácil", prompt: "Qual comando envia commits locais para o remoto?", options: ["git send", "git upload", "git push", "git remote add"], answer: 2, rationale: "git push publica commits locais em um remoto." },
      { id: "B2", difficulty: "fácil", prompt: "Como baixar um repositório remoto pela primeira vez?", options: ["git pull", "git fetch", "git clone", "git init --remote"], answer: 2, rationale: "git clone cria a cópia inicial completa do repositório remoto." },
      { id: "B3", difficulty: "médio", prompt: "Qual afirmação descreve melhor git fetch?", options: ["Integra automaticamente as mudanças na sua branch atual", "Só envia tags para o remoto", "Atualiza referências remotas sem integrar automaticamente na branch atual", "Cria um commit de merge sempre"], answer: 2, rationale: "fetch baixa objetos e atualiza referências remotas, mas não altera automaticamente sua branch de trabalho." },
      { id: "B4", difficulty: "médio", prompt: "Quando um pull pode ser resolvido por fast-forward?", options: ["Quando o remoto e o local têm commits diferentes em paralelo", "Quando sua branch local é ancestral direta do remoto", "Quando existe conflito manual", "Somente após um push"], answer: 1, rationale: "Fast-forward acontece quando o histórico local apenas precisa avançar até um descendente já existente." },
      { id: "B5", difficulty: "difícil", prompt: "Seu push foi rejeitado com 'fetch first'. O que isso normalmente indica?", options: ["Seu repositório local não tem branch main", "O remoto tem trabalho que você ainda não integrou", "O commit precisa de mensagem mais clara", "Você deve apagar a branch e começar de novo"], answer: 1, rationale: "A rejeição costuma significar que o remoto avançou e você precisa integrar esse trabalho antes de publicar o seu." },
    ],
    practicals: [
      {
        id: "B-P1",
        difficulty: "intro",
        brief: "Inspecionar o remoto e atualizar",
        scenario:
          "Antes de mexer no histórico, descubra para onde o repositório aponta e atualize sua branch local com o que veio do servidor.",
        hints: [
          "Um comando mostra a lista de remotos; outro integra o que já está publicado.",
          "Olhe para `git remote -v` e depois pense em trazer o que está faltando.",
          "Sequência possível: `git remote -v` → `git pull`.",
        ],
        hintPenalty: 4,
        reward: 18,
        setup: "remote-collab",
        validate: (s, executed) =>
          executed.some((command) => command.startsWith("git remote")) &&
          executed.some((command) => command.startsWith("git pull")) &&
          !s.remoteAhead,
      },
      {
        id: "B-P2",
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
        reward: 24,
        setup: "remote-collab",
        validate: (s, executed) =>
          !s.remoteAhead &&
          s.localAhead === 0 &&
          s.commits.length >= 4 &&
          executed.some((command) => command.startsWith("git push")),
      },
      {
        id: "B-P3",
        difficulty: "desastre",
        brief: "Ler sincronização antes de publicar",
        scenario:
          "Você suspeita que o remoto avançou. Atualize a branch, revise o histórico resultante e só então confirme que está seguro publicar.",
        hints: [
          "Nem toda atualização remota exige commit de merge; às vezes o Git só avança o ponteiro.",
          "Depois de integrar, vale verificar o passado com um comando de histórico.",
          "Pense em: `git pull` → `git log` → `git push`.",
        ],
        hintPenalty: 6,
        reward: 32,
        setup: "remote-collab",
        validate: (s, executed) =>
          !s.remoteAhead &&
          executed.some((command) => command.startsWith("git pull")) &&
          executed.some((command) => command.startsWith("git log")) &&
          executed.some((command) => command.startsWith("git push")),
      },
    ],
  },
  C: {
    lesson: C_LESSON,
    quiz: [
      { id: "C1", difficulty: "fácil", prompt: "Qual comando cria uma branch chamada feature?", options: ["git branch feature", "git new feature", "git checkout feature", "git make feature"], answer: 0, rationale: "git branch <nome> cria uma nova referência a partir do HEAD atual." },
      { id: "C2", difficulty: "fácil", prompt: "Como alternar para uma branch existente?", options: ["git move dev", "git checkout dev", "git branch dev", "git switch --new dev"], answer: 1, rationale: "git checkout (ou git switch) muda o HEAD para outra branch existente." },
      { id: "C3", difficulty: "médio", prompt: "Qual alternativa cria e já entra em uma nova branch?", options: ["git branch -m feature", "git checkout -b feature", "git checkout feature", "git merge feature"], answer: 1, rationale: "git checkout -b combina criação e troca em uma só operação." },
      { id: "C4", difficulty: "médio", prompt: "Qual ideia descreve melhor uma branch no Git?", options: ["Uma cópia completa separada do projeto", "Um servidor remoto paralelo", "Um ponteiro para uma linha de commits", "Uma pasta oculta dentro do repositório"], answer: 2, rationale: "Branch é uma referência móvel para commits, não uma duplicação inteira do projeto." },
      { id: "C5", difficulty: "difícil", prompt: "O que acontece com o HEAD quando você faz checkout para outra branch?", options: ["Ele passa a apontar para a nova branch selecionada", "Ele é apagado e recriado no próximo commit", "Ele vira o nome do último arquivo alterado", "Ele aponta sempre para o remoto origin"], answer: 0, rationale: "No uso normal, HEAD acompanha a branch atualmente selecionada." },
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
      {
        id: "C-P2",
        difficulty: "padrão",
        brief: "Criar branch e voltar para a main",
        scenario:
          'Crie uma branch chamada "feature", entre nela e depois retorne para a branch main sem perder a referência criada.',
        hints: [
          "A tarefa exige criar, trocar e depois voltar.",
          "Você pode usar o atalho de criação e depois fazer checkout para a branch original.",
          'Exemplo: `git checkout -b feature` → `git checkout main`.',
        ],
        hintPenalty: 5,
        reward: 22,
        validate: (s) => s.currentBranch === "main" && s.branchHeads.feature !== undefined,
      },
      {
        id: "C-P3",
        difficulty: "desastre",
        brief: "Visualizar e organizar o espaço de branches",
        scenario:
          'Crie uma branch "release", liste as branches disponíveis e termine trabalhando na própria release.',
        hints: [
          "Você vai precisar de um comando para criar, outro para listar e outro para entrar.",
          "Se quiser, pode criar com `git branch` e trocar com `git checkout`.",
          'Meta final: branch release existe, você está nela e o comando `git branch` foi usado para inspeção.',
        ],
        hintPenalty: 6,
        reward: 33,
        validate: (s, executed) =>
          s.currentBranch === "release" &&
          s.branchHeads.release !== undefined &&
          executed.some((command) => command === "git branch"),
      },
    ],
  },
  D: {
    lesson: D_LESSON,
    quiz: [
      { id: "D1", difficulty: "fácil", prompt: "Qual comando integra a branch feature na atual?", options: ["git merge feature", "git rebase main", "git pull feature", "git push feature"], answer: 0, rationale: "git merge integra outra branch na branch atual." },
      {
        id: "D2",
        difficulty: "médio",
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
      {
        id: "D3",
        difficulty: "médio",
        prompt: "Quando um merge pode acontecer por fast-forward?",
        options: [
          "Quando a branch atual é ancestral direta da branch que será integrada",
          "Quando sempre existe conflito manual",
          "Quando o remoto está indisponível",
          "Somente se a branch tiver sido criada com git switch",
        ],
        answer: 0,
        rationale: "Fast-forward acontece quando basta mover o ponteiro da branch atual até um descendente já existente.",
      },
      {
        id: "D4",
        difficulty: "difícil",
        prompt: "O que distingue um true merge de um fast-forward no histórico?",
        options: [
          "O true merge cria um commit com dois pais; o fast-forward não cria commit de merge",
          "O true merge apaga o histórico anterior",
          "O fast-forward sempre gera conflito",
          "Não existe diferença estrutural entre eles",
        ],
        answer: 0,
        rationale: "No true merge nasce um merge commit; no fast-forward o Git apenas move o ponteiro da branch.",
      },
    ],
    practicals: [
      {
        id: "D-P1",
        difficulty: "intro",
        brief: "Fazer um fast-forward na main",
        scenario:
          'Você está na main e a branch "feature" está apenas à frente, sem divergência. Faça a integração.',
        setup: "feature-ready",
        hints: [
          "Confira em qual branch você está antes de mesclar.",
          "Se a main só estiver atrás da feature, o Git pode simplesmente avançar o ponteiro.",
          "Solução: git merge feature.",
        ],
        hintPenalty: 5,
        reward: 20,
        validate: (s) =>
          s.mergedBranches.includes("feature") &&
          s.head === s.branchHeads.feature,
      },
      {
        id: "D-P2",
        difficulty: "padrão",
        brief: "Gerar um merge commit real",
        scenario:
          'As branches "main" e "feature" avançaram em paralelo. Integre a feature na main preservando explicitamente o encontro dos históricos.',
        setup: "diverged-branches",
        hints: [
          "Aqui não há fast-forward, porque as duas linhas andaram.",
          "O resultado esperado é um commit de merge com dois pais.",
          "Basta executar o merge a partir da main: `git merge feature`.",
        ],
        hintPenalty: 5,
        reward: 24,
        validate: (s) => {
          const latest = s.commits[s.commits.length - 1];
          return (
            s.mergedBranches.includes("feature") &&
            latest?.parents.length === 2
          );
        },
      },
      {
        id: "D-P3",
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
