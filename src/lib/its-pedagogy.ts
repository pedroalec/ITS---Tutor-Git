import {
  DOMAIN_NODES,
  NODE_CONTENT,
  type PracticalChallenge,
  type NodeId,
} from "./its-domain";
import type { LearnerEventRecord } from "./its-event-contract";
import { UNLOCK_THRESHOLD, nextNodeId } from "./its-proficiency";
import {
  getNodeProgressSummary,
  type StudentModelState,
} from "./its-student-model";

export interface BugInterventionContent {
  title: string;
  diagnosis: string;
  concept: string;
  recoverySteps: string[];
  reflectionPrompt: string;
  example?: string;
  repeatedGuidance?: string;
}

const BUG_INTERVENTION_LIBRARY: Record<string, BugInterventionContent> = {
  "no-repo": {
    title: "Repositório ainda não inicializado",
    diagnosis:
      "Você tentou usar comandos do Git antes de criar a estrutura do repositório.",
    concept:
      "`git init` é o ponto de partida. Sem ele, o Git não cria a pasta `.git` e não tem onde registrar histórico, staging ou referências.",
    recoverySteps: [
      "Crie o repositório com `git init`.",
      "Confira o estado com `git status` para ver se o Git já reconhece o diretório.",
      "Só depois siga para `git add` e `git commit`.",
    ],
    reflectionPrompt:
      "Antes de pensar em versionar arquivos, qual comando transforma uma pasta comum em repositório Git?",
    example: "Sequência segura: `git init` → `git status` → `git add .`",
    repeatedGuidance:
      "Esse erro repetido sugere que vale revisar o ciclo básico do nó A: inicializar → preparar → commitar.",
  },
  "add-empty": {
    title: "Faltou dizer o que vai para a staging",
    diagnosis:
      "O comando `git add` foi usado sem arquivo, pasta ou atalho como `.`.",
    concept:
      "A staging area é uma seleção intencional do que vai para o próximo commit. O Git precisa saber exatamente o alvo dessa preparação.",
    recoverySteps: [
      "Se quiser adicionar tudo, use `git add .`.",
      "Se quiser ser específico, use `git add <arquivo>`.",
      "Depois rode `git status` para confirmar o que entrou na staging.",
    ],
    reflectionPrompt:
      "Você quer preparar tudo ou só um arquivo específico? Qual alvo faz mais sentido aqui?",
    example: "Exemplo: `git add README.md` ou `git add .`",
    repeatedGuidance:
      "Se isso estiver se repetindo, vale prestar atenção na diferença entre diretório de trabalho e staging area.",
  },
  "commit-empty-stage": {
    title: "Não há mudanças preparadas para o commit",
    diagnosis: "Você pediu um commit, mas a staging area ainda está vazia.",
    concept:
      "Commit grava o que já foi preparado com `git add`. Ele não pega automaticamente tudo que está no diretório de trabalho.",
    recoverySteps: [
      "Veja o que mudou com `git status`.",
      "Prepare os arquivos desejados com `git add <arquivo>` ou `git add .`.",
      "Repita o commit depois que a staging estiver preenchida.",
    ],
    reflectionPrompt:
      "Qual etapa do ciclo `editar → add → commit` ainda não aconteceu neste cenário?",
    example:
      'Ciclo esperado: editar arquivos → `git add .` → `git commit -m "mensagem"`',
    repeatedGuidance:
      "Erro recorrente aqui geralmente indica que a noção de staging ainda não consolidou. Vale reler essa parte da lição.",
  },
  "commit-no-message": {
    title: "O commit ficou sem mensagem",
    diagnosis:
      "O Git precisa de uma mensagem para registrar a intenção daquela versão.",
    concept:
      "A mensagem do commit ajuda você e outras pessoas a entenderem por que aquela mudança entrou no histórico.",
    recoverySteps: [
      'Use `git commit -m "sua mensagem"`.',
      "Escreva uma mensagem curta, específica e descritiva.",
      "Evite mensagens genéricas como `teste` ou `mudanças` quando puder.",
    ],
    reflectionPrompt:
      "Se outra pessoa abrisse o histórico, o que essa versão precisaria comunicar em uma frase curta?",
    example: 'Exemplo: `git commit -m "Adiciona README inicial"`',
    repeatedGuidance:
      "Se isso voltar a acontecer, tente pensar na mensagem antes de digitar o comando inteiro.",
  },
  "push-needs-pull": {
    title: "Seu remoto está na frente",
    diagnosis:
      "Você tentou publicar commits locais, mas o remoto já recebeu trabalho que ainda não está na sua máquina.",
    concept:
      "Em fluxos colaborativos, `git pull` traz o que mudou no remoto antes de você tentar enviar seu próprio histórico com `git push`.",
    recoverySteps: [
      "Faça `git pull` para integrar as mudanças remotas.",
      "Resolva qualquer divergência, se aparecer.",
      "Depois tente `git push` novamente.",
    ],
    reflectionPrompt:
      "Se o servidor já tem commits novos, qual comando vem antes do push para sincronizar seu histórico?",
    example: "Fluxo seguro: `git pull` → revisar estado → `git push`",
    repeatedGuidance:
      "Se a rejeição estiver se repetindo, pense em `pull antes de push` como regra operacional do nó B.",
  },
  "checkout-missing-branch": {
    title: "A branch de destino ainda não existe",
    diagnosis:
      "Você tentou trocar para uma branch que o repositório ainda não conhece.",
    concept:
      "Criar uma branch e entrar nela podem ser duas ações separadas. O Git só consegue alternar para algo que já existe.",
    recoverySteps: [
      "Crie a branch com `git branch <nome>` e depois use `git checkout <nome>`.",
      "Ou faça tudo de uma vez com `git checkout -b <nome>`.",
      "Confirme com `git branch` qual branch está ativa.",
    ],
    reflectionPrompt:
      "Neste cenário, você queria apenas trocar de branch ou criar uma nova também?",
    example: "Atalho útil: `git checkout -b feature`",
    repeatedGuidance:
      "Se isso se repetir, vale reforçar a diferença entre `branch` e `checkout` no nó C.",
  },
  "unrelated-histories": {
    title: "As histórias não têm ancestral comum",
    diagnosis:
      "O Git recusou a mesclagem porque as duas branches vieram de repositórios independentes.",
    concept:
      "Quando duas linhas de histórico não compartilham raiz, o Git pede confirmação explícita para evitar unir projetos sem querer.",
    recoverySteps: [
      "Verifique se a fusão é realmente intencional.",
      "Use `git merge <branch> --allow-unrelated-histories` se quiser preservar os dois históricos.",
      "Revise o resultado para garantir que a união fez sentido.",
    ],
    reflectionPrompt:
      "O problema aqui é conflito de arquivo ou ausência total de ancestral comum entre as histórias?",
    example: "Exemplo: `git merge foreign-main --allow-unrelated-histories`",
    repeatedGuidance:
      "Se esse caso estiver confuso, pense que o Git não está pedindo correção de sintaxe, e sim confirmação de intenção.",
  },
  "unknown-subcommand": {
    title: "Esse subcomando não existe no Git",
    diagnosis:
      "O verbo usado depois de `git` não é reconhecido pelo simulador nem pelo Git real.",
    concept:
      "No Git, precisão importa. Pequenas trocas no nome do subcomando já mudam tudo, porque cada verbo corresponde a uma operação específica.",
    recoverySteps: [
      "Compare o comando digitado com o objetivo da missão.",
      "Use `git help` se quiser lembrar a lista de comandos suportados aqui.",
      "Tente novamente com o subcomando exato.",
    ],
    reflectionPrompt:
      "Qual ação você quer executar de verdade: inicializar, preparar, commitar, sincronizar, ramificar ou mesclar?",
    example: "Exemplo de correção: trocar `git start` por `git init`",
    repeatedGuidance:
      "Se o erro estiver recorrente, reduza a velocidade e confirme o nome do comando antes de enviar.",
  },
  "not-git": {
    title: "O ambiente aceita apenas comandos Git",
    diagnosis:
      "Você digitou um comando fora do conjunto esperado do simulador.",
    concept:
      "Neste ITS, o foco é exercitar a tomada de decisão em Git. Por isso, o terminal está restrito a comandos `git ...`.",
    recoverySteps: [
      "Volte ao objetivo da missão.",
      "Escolha o comando Git que move o estado do repositório na direção certa.",
      "Digite novamente começando com `git`.",
    ],
    reflectionPrompt:
      "Que operação de versionamento você quer realizar neste momento?",
    example:
      "Em vez de `ls`, aqui vale mais `git status` para inspecionar o estado.",
    repeatedGuidance:
      "Se isso se repetir, pense no terminal como um laboratório focado em decisões de Git, não como shell geral.",
  },
  "add-missing": {
    title: "O arquivo informado não existe neste cenário",
    diagnosis:
      "O alvo passado para `git add` não foi encontrado no diretório de trabalho atual.",
    concept:
      "Para adicionar algo à staging, o arquivo precisa existir e o nome precisa bater com o que está disponível no cenário.",
    recoverySteps: [
      "Revise quais arquivos estão no diretório atual usando `git status`.",
      "Use o nome correto do arquivo ou `git add .` para preparar tudo.",
      "Confirme a staging antes de commitar.",
    ],
    reflectionPrompt:
      "Você digitou o nome de um arquivo real deste cenário ou está assumindo um arquivo que não existe aqui?",
    example: "Atalho seguro quando a missão pede tudo: `git add .`",
    repeatedGuidance:
      "Se isso estiver reaparecendo, tente sempre observar o estado do cenário antes de escolher o alvo do `add`.",
  },
};

export interface ActiveIntervention extends BugInterventionContent {
  bug: string;
  repeatCount: number;
}

export interface AdaptiveCoachPlan {
  title: string;
  summary: string;
  rationale: string;
  tone: "focus" | "warning" | "success";
  actionLabel: string;
  targetTab: "lesson" | "theory" | "practical";
  checklist: string[];
  suggestedSectionId?: string;
  suggestedSectionTitle?: string;
  blockingBug?: string;
  recommendedChallengeId?: string;
  recoveryTrack: RecoveryTrackStep[];
  spacedReview: SpacedReviewPrompt[];
  missionSequence: MissionRecommendation[];
}

export interface RecoveryTrackStep {
  title: string;
  detail: string;
  targetTab: "lesson" | "theory" | "practical";
  status: "current" | "next" | "later";
}

export interface SpacedReviewPrompt {
  nodeId: NodeId;
  title: string;
  reason: string;
  dueLabel: string;
  targetTab: "lesson" | "theory";
  sectionId?: string;
  sectionTitle?: string;
}

export interface MissionRecommendation {
  challengeId: string;
  nodeId: NodeId;
  difficulty: PracticalChallenge["difficulty"];
  reason: string;
  recommended: boolean;
}

export function getBugIntervention(
  bug: string,
  repeatCount: number,
): ActiveIntervention | null {
  const base = BUG_INTERVENTION_LIBRARY[bug];
  if (!base) return null;

  return {
    ...base,
    bug,
    repeatCount,
  };
}

export function getBugLabel(bug: string) {
  return BUG_INTERVENTION_LIBRARY[bug]?.title ?? bug;
}

export function buildAdaptiveCoachPlan({
  activeNode,
  recentEvents,
  state,
}: {
  activeNode: NodeId;
  recentEvents: LearnerEventRecord[];
  state: StudentModelState;
}): AdaptiveCoachPlan {
  const summary = getNodeProgressSummary(state, activeNode);
  const nodeEvents = recentEvents.filter((event) => event.nodeId === activeNode);
  const latestChallengeId = nodeEvents.find((event) => event.challengeId)?.challengeId;
  const repeatedBug = getMostFrequentBug(nodeEvents);
  const hintEvents = nodeEvents.filter(
    (event) => event.type === "hint_revealed",
  ).length;
  const attemptEvents = nodeEvents.filter(
    (event) => event.type === "practical_attempt_started",
  ).length;
  const solvedEvents = nodeEvents.filter(
    (event) => event.type === "practical_solved",
  ).length;
  const spacedReview = buildSpacedReviewPrompts(activeNode, recentEvents, state);
  const missionSequence = buildMissionSequence(activeNode, state);
  const recoveryTrack = buildRecoveryTrack({
    activeNode,
    latestChallengeId,
    repeatedBug: repeatedBug?.bug,
    state,
  });

  if (
    !state.lessonCompleted[activeNode] &&
    summary.lessonState.readCount < Math.max(1, summary.lessonState.total)
  ) {
    return {
      title: "Consolide a base antes de acelerar",
      summary:
        "Você ainda não fechou a leitura principal deste nó. Terminar essa base reduz tentativas desperdiçadas no terminal.",
      rationale:
        "No pré-projeto do ITS, a intervenção deve acontecer antes do erro virar padrão. Aqui o melhor ganho vem de fechar o estudo guiado.",
      tone: "focus",
      actionLabel: "Retomar lição",
      targetTab: "lesson",
      checklist: [
        "Concluir as seções que ainda não foram marcadas como lidas.",
        "Observar os exemplos de comando antes de voltar para a prática.",
        "Fechar a lição com o resumo do nó.",
      ],
      suggestedSectionId: getFirstUnreadSectionId(activeNode, state),
      suggestedSectionTitle: getSectionTitle(
        activeNode,
        getFirstUnreadSectionId(activeNode, state),
      ),
      recoveryTrack,
      spacedReview,
      missionSequence,
    };
  }

  if (repeatedBug && repeatedBug.count >= 2) {
    const intervention = getBugIntervention(repeatedBug.bug, repeatedBug.count);
    const suggestedSectionId = getSuggestedSectionForBug(activeNode, repeatedBug.bug);

    return {
      title: `Intervenção imediata: ${getBugLabel(repeatedBug.bug)}`,
      summary:
        intervention?.diagnosis ??
        "Você repetiu um erro conceitual que merece revisão antes da próxima tentativa.",
      rationale:
        intervention?.concept ??
        "A próxima melhor ação é revisar o conceito e então repetir a missão com intenção mais clara.",
      tone: "warning",
      actionLabel: "Revisar conceito",
      targetTab: "lesson",
      checklist:
        intervention?.recoverySteps ?? [
          "Revisar o conceito central ligado ao erro.",
          "Voltar para a missão só depois de checar a sequência correta.",
          "Executar novamente com menos tentativas por adivinhação.",
        ],
      suggestedSectionId,
      suggestedSectionTitle: getSectionTitle(activeNode, suggestedSectionId),
      blockingBug: repeatedBug.bug,
      recommendedChallengeId: latestChallengeId ?? undefined,
      recoveryTrack: buildRecoveryTrack({
        activeNode,
        latestChallengeId,
        repeatedBug: repeatedBug.bug,
        state,
      }),
      spacedReview,
      missionSequence,
    };
  }

  if (
    summary.theoryCompletedCount < summary.content.quiz.length &&
    summary.nodeProf.theory <= summary.nodeProf.practical
  ) {
    return {
      title: "Hora de fechar a parte conceitual",
      summary:
        "Sua prática já andou mais do que a teoria. Fechar o quiz agora ajuda a estabilizar o vocabulário e a tomada de decisão.",
      rationale:
        "O ITS funciona melhor quando o aluno alterna compreensão declarativa e execução prática, em vez de insistir só no terminal.",
      tone: "focus",
      actionLabel: "Ir para teoria",
      targetTab: "theory",
      checklist: [
        "Responder as questões restantes do quiz deste nó.",
        "Ler o racional das respostas para consolidar o porquê.",
        "Voltar para a prática só depois de subir a teoria.",
      ],
      recoveryTrack,
      spacedReview,
      missionSequence,
    };
  }

  if (
    summary.practicalCompletedCount < summary.content.practicals.length &&
    (hintEvents >= 2 || attemptEvents >= 2) &&
    solvedEvents === 0
  ) {
    return {
      title: "Refaça a missão com apoio mínimo",
      summary:
        "Você já acumulou sinais de atrito nesta missão. Vale uma nova tentativa mais deliberada, usando menos tentativa e erro.",
      rationale:
        "Muitas dicas e reinícios seguidos costumam indicar execução sem modelo mental estável. Uma pausa estratégica melhora a retenção.",
      tone: "warning",
      actionLabel: "Voltar para prática",
      targetTab: "practical",
      checklist: [
        "Dizer em voz alta ou mentalmente a sequência antes de enviar o comando.",
        "Usar `git status` como checkpoint entre ações.",
        "Tentar resolver a próxima execução com menos dicas do que antes.",
      ],
      recommendedChallengeId:
        latestChallengeId ?? summary.content.practicals[0]?.id ?? undefined,
      recoveryTrack,
      spacedReview,
      missionSequence,
    };
  }

  if (summary.total < UNLOCK_THRESHOLD) {
    const practicalBehind = summary.nodeProf.practical < summary.nodeProf.theory;

    return {
      title: "Empurre este nó até o desbloqueio",
      summary: practicalBehind
        ? "Sua prática ainda está atrás da teoria. Resolver as missões agora é o caminho mais curto para liberar o próximo módulo."
        : "Sua teoria ainda pode subir mais um pouco para tornar o desbloqueio mais estável.",
      rationale:
        "O próximo módulo abre com 80% de proficiência total. O tutor deve orientar o aluno para a frente de trabalho que mais reduz esse gap.",
      tone: "focus",
      actionLabel: practicalBehind ? "Treinar prática" : "Refinar teoria",
      targetTab: practicalBehind ? "practical" : "theory",
      checklist: practicalBehind
        ? [
            "Resolver a missão atual com menos dicas.",
            "Evitar repetir comandos sem checar o estado.",
            "Buscar uma execução limpa para aumentar a proficiência prática.",
          ]
        : [
            "Fechar as questões restantes do nó.",
            "Revisar o resumo da lição antes de responder.",
            "Usar a prática depois para confirmar o conceito.",
          ],
      recommendedChallengeId:
        summary.content.practicals[summary.practicalCompletedCount]?.id ??
        summary.content.practicals[0]?.id ??
        undefined,
      recoveryTrack,
      spacedReview,
      missionSequence,
    };
  }

  const nextNode = nextNodeId(activeNode);

  if (nextNode) {
    return {
      title: "Nó dominado. Hora de avançar",
      summary:
        "Você já acumulou proficiência suficiente neste módulo. O melhor ganho agora está em começar o próximo conteúdo.",
      rationale:
        "Quando o aluno domina o nó atual, o ITS deve reduzir redundância e manter o fluxo de progressão.",
      tone: "success",
      actionLabel: `Abrir ${DOMAIN_NODES.find((node) => node.id === nextNode)?.title ?? "próximo nó"}`,
      targetTab: "lesson",
      checklist: [
        "Avançar para o próximo nó desbloqueado.",
        "Ler a introdução do novo conteúdo antes da prática.",
        "Usar o nó atual como referência se surgir dúvida.",
      ],
      recoveryTrack,
      spacedReview,
      missionSequence,
    };
  }

  return {
    title: "Trilha concluída neste recorte",
    summary:
      "Você concluiu os módulos disponíveis e já pode focar em consolidar velocidade, precisão e autonomia.",
    rationale:
      "Quando não há novo módulo a liberar, o tutor passa do desbloqueio para consolidação.",
    tone: "success",
    actionLabel: "Reforçar prática",
    targetTab: "practical",
    checklist: [
      "Refazer missões com menos dicas.",
      "Observar se a sequência de comandos já sai naturalmente.",
      "Usar os cenários de desastre como revisão final.",
    ],
    recoveryTrack,
    spacedReview,
    missionSequence,
  };
}

function buildRecoveryTrack({
  activeNode,
  latestChallengeId,
  repeatedBug,
  state,
}: {
  activeNode: NodeId;
  latestChallengeId?: string | null;
  repeatedBug?: string;
  state: StudentModelState;
}): RecoveryTrackStep[] {
  const sectionId = repeatedBug
    ? getSuggestedSectionForBug(activeNode, repeatedBug)
    : getFirstUnreadSectionId(activeNode, state);
  const sectionTitle = getSectionTitle(activeNode, sectionId);
  const quizPending =
    getNodeProgressSummary(state, activeNode).theoryCompletedCount <
    NODE_CONTENT[activeNode].quiz.length;

  return [
    {
      title: sectionTitle
        ? `Revisar ${sectionTitle}`
        : "Revisar o conceito central",
      detail: repeatedBug
        ? `Voltar ao ponto em que o erro "${getBugLabel(repeatedBug)}" nasce.`
        : "Consolidar a base do nó antes da próxima execução.",
      targetTab: "lesson",
      status: "current",
    },
    {
      title: quizPending ? "Fechar checkpoint teórico" : "Validar entendimento",
      detail: quizPending
        ? "Responder as questões pendentes para confirmar o modelo mental."
        : "Usar a teoria como confirmação rápida do conceito revisado.",
      targetTab: "theory",
      status: "next",
    },
    {
      title: latestChallengeId
        ? `Reexecutar ${latestChallengeId}`
        : "Retornar para a missão prática",
      detail:
        "Tentar novamente com menos improviso, usando o estado do repositório como checkpoint.",
      targetTab: "practical",
      status: "later",
    },
  ];
}

function buildSpacedReviewPrompts(
  activeNode: NodeId,
  recentEvents: LearnerEventRecord[],
  state: StudentModelState,
) {
  const prompts: SpacedReviewPrompt[] = [];
  const candidateNodes = DOMAIN_NODES.map((node) => node.id).filter(
    (nodeId) =>
      state.proficiency[nodeId].theory > 0 &&
      (nodeId === activeNode || totalTheoryBelowStability(nodeId, state)),
  );

  for (const nodeId of candidateNodes) {
    const nodeEvents = recentEvents.filter(
      (event) =>
        event.nodeId === nodeId &&
        (event.type === "theory_answered" || event.type === "bug_triggered"),
    );
    const latestTheoryEvent = nodeEvents.find(
      (event) => event.type === "theory_answered",
    );
    const latestBugEvent = nodeEvents.find(
      (event) => event.type === "bug_triggered",
    );
    const theoryAge = latestTheoryEvent
      ? daysBetween(latestTheoryEvent.occurredAt, new Date().toISOString())
      : 99;

    if (latestBugEvent || theoryAge >= 1) {
      const sectionId = latestBugEvent?.bugId
        ? getSuggestedSectionForBug(nodeId, latestBugEvent.bugId)
        : NODE_CONTENT[nodeId].lesson.sections[0]?.id;

      prompts.push({
        nodeId,
        title: `Revisão espaçada do nó ${nodeId}`,
        reason: latestBugEvent?.bugId
          ? `O conceito ligado a "${getBugLabel(latestBugEvent.bugId)}" merece revisão breve.`
          : "Seu último reforço teórico deste nó já esfriou e vale uma recapitulação curta.",
        dueLabel: latestBugEvent ? "agora" : theoryAge >= 3 ? "hoje" : "em breve",
        targetTab: latestBugEvent ? "lesson" : "theory",
        sectionId,
        sectionTitle: getSectionTitle(nodeId, sectionId),
      });
    }
  }

  return prompts.slice(0, 2);
}

function buildMissionSequence(
  activeNode: NodeId,
  state: StudentModelState,
): MissionRecommendation[] {
  const recommendations: MissionRecommendation[] = [];
  const currentNodeChallenges = NODE_CONTENT[activeNode].practicals;

  for (const challenge of currentNodeChallenges) {
    const solved = state.challengeScores[challenge.id] !== undefined;
    recommendations.push({
      challengeId: challenge.id,
      nodeId: activeNode,
      difficulty: challenge.difficulty,
      recommended: !solved,
      reason: solved
        ? "Já concluída. Vale repetir só se quiser reduzir dicas e consolidar."
        : buildCurrentNodeMissionReason(challenge),
    });
  }

  const nextNode = nextNodeId(activeNode);

  if (
    nextNode &&
    getNodeProgressSummary(state, activeNode).total >= UNLOCK_THRESHOLD
  ) {
    const nextChallenge = NODE_CONTENT[nextNode].practicals[0];

    if (nextChallenge) {
      recommendations.push({
        challengeId: nextChallenge.id,
        nodeId: nextNode,
        difficulty: nextChallenge.difficulty,
        recommended: true,
        reason:
          "Próxima subida de dificuldade natural para manter progressão sem pular etapas.",
      });
    }
  }

  return recommendations.slice(0, 3);
}

function getMostFrequentBug(events: LearnerEventRecord[]) {
  const bugCounts = new Map<string, number>();

  for (const event of events) {
    if (event.type !== "bug_triggered" || !event.bugId) continue;
    bugCounts.set(event.bugId, (bugCounts.get(event.bugId) ?? 0) + 1);
  }

  let winner: { bug: string; count: number } | null = null;

  for (const [bug, count] of bugCounts.entries()) {
    if (!winner || count > winner.count) {
      winner = { bug, count };
    }
  }

  return winner;
}

function getSuggestedSectionForBug(nodeId: NodeId, bug: string) {
  const map: Partial<Record<NodeId, Record<string, string>>> = {
    A: {
      "no-repo": "A-L1",
      "add-empty": "A-L2",
      "add-missing": "A-L2",
      "commit-empty-stage": "A-L3",
      "commit-no-message": "A-L3",
    },
    B: {
      "push-needs-pull": "B-L2",
    },
    C: {
      "checkout-missing-branch": "C-L1",
    },
    D: {
      "unrelated-histories": "D-L2",
    },
  };

  return map[nodeId]?.[bug];
}

function getSectionTitle(nodeId: NodeId, sectionId?: string) {
  if (!sectionId) return undefined;

  return NODE_CONTENT[nodeId].lesson.sections.find(
    (section) => section.id === sectionId,
  )?.title;
}

function getFirstUnreadSectionId(nodeId: NodeId, state: StudentModelState) {
  const readCount = state.lessonProgress[nodeId].readCount;
  return NODE_CONTENT[nodeId].lesson.sections[readCount]?.id;
}

function totalTheoryBelowStability(nodeId: NodeId, state: StudentModelState) {
  return state.proficiency[nodeId].theory < 70;
}

function daysBetween(olderIso: string, newerIso: string) {
  const older = Date.parse(olderIso);
  const newer = Date.parse(newerIso);

  if (Number.isNaN(older) || Number.isNaN(newer)) return 99;
  return Math.floor((newer - older) / (1000 * 60 * 60 * 24));
}

function buildCurrentNodeMissionReason(challenge: PracticalChallenge) {
  if (challenge.difficulty === "intro") {
    return "Melhor ponto de entrada para ganhar tração sem sobrecarga.";
  }

  if (challenge.difficulty === "desastre") {
    return "Cenário de consolidação avançada, ideal depois das missões padrão.";
  }

  return "Missão principal para transformar conceito em procedimento repetível.";
}
