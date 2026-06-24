import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { DomainGraph } from "@/components/its/DomainGraph";
import { TheoryQuiz } from "@/components/its/TheoryQuiz";
import { TerminalSimulator } from "@/components/its/TerminalSimulator";
import { LessonView } from "@/components/its/LessonView";
import { TeacherDashboard } from "@/components/its/TeacherDashboard";
import { Input } from "@/components/ui/input";
import {
  clearStoredStudentLearnerId,
  clearStoredTeacherSecret,
  getStoredStudentLearnerId,
  getStoredTeacherSecret,
  setStoredStudentLearnerId,
  setStoredTeacherSecret,
} from "@/lib/its-auth-storage";
import {
  DOMAIN_NODES,
  type NodeId,
  type PracticalChallenge,
} from "@/lib/its-domain";
import {
  PRACTICAL_WEIGHT,
  THEORY_WEIGHT,
  UNLOCK_THRESHOLD,
  isUnlocked,
  nextNodeId,
  remainingToUnlock,
  totalProficiency,
  type MissionStatus,
} from "@/lib/its-proficiency";
import {
  clearITSProgress,
  loadITSProgress,
  saveITSProgress,
  type ITSProgressSnapshot,
} from "@/lib/its-progress-storage";
import type {
  CohortDashboard,
  LearnerProfile,
} from "@/lib/its-learner-contract";
import type {
  LearnerEventInput,
  LearnerEventRecord,
} from "@/lib/its-event-contract";
import {
  authenticateTeacher,
  bootstrapLearnerProfile,
  loadCohortDashboard,
  loadStudentRoster,
  registerStudent,
  updateLearnerProfile,
} from "@/lib/its-learner-server";
import {
  loadLearnerEvents,
  saveLearnerEvent,
} from "@/lib/its-event-server";
import {
  loadLearnerProgress,
  saveLearnerProgress,
} from "@/lib/its-progress-server";
import {
  applyBugEvent,
  applyHintEvent,
  applyLessonCompletion,
  applyLessonProgress,
  applyPracticalCompletion,
  applyTheoryAnswer,
  buildMasterySnapshot,
  buildMissionItems,
  createInitialStudentModelState,
  getNodeProgressSummary,
  hydrateStudentModelState,
  type StudentModelState,
} from "@/lib/its-student-model";
import {
  buildAdaptiveCoachPlan,
  getBugLabel,
} from "@/lib/its-pedagogy";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Brain,
  CheckCircle2,
  RotateCcw,
  GitBranch,
  GraduationCap,
  Lightbulb,
  Lock,
  Sparkles,
  Target,
  Terminal,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "GitTutor — ITS para Fundamentos do Git" },
      {
        name: "description",
        content:
          "Sistema Tutor Inteligente que ensina Git através de teoria, terminal simulado, dicas progressivas e visualização da árvore de commits.",
      },
      { property: "og:title", content: "GitTutor — ITS para Git" },
      {
        property: "og:description",
        content:
          "Aprenda Git com teoria, prática, dicas progressivas e painel pedagógico.",
      },
    ],
  }),
  component: ITSPage,
});

type Tab = "lesson" | "theory" | "practical";
type View = "student" | "teacher";
const EMPTY_MASTERY_SNAPSHOT: Record<NodeId, number> = {
  A: 0,
  B: 0,
  C: 0,
  D: 0,
};

function ITSPage() {
  const [hydrated, setHydrated] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [rosterState, setRosterState] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const [saveState, setSaveState] = useState<"idle" | "saved">("idle");
  const [serverSyncState, setServerSyncState] = useState<
    "idle" | "syncing" | "synced" | "error"
  >("idle");
  const [profileState, setProfileState] = useState<
    "idle" | "loading" | "saving" | "saved" | "error"
  >("idle");
  const [dashboardState, setDashboardState] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const [eventsState, setEventsState] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const [teacherAuthState, setTeacherAuthState] = useState<
    "idle" | "authenticating" | "ready" | "error"
  >("idle");
  const [studentCreateState, setStudentCreateState] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [view, setView] = useState<View>("student");
  const [active, setActive] = useState<NodeId>("A");
  const [studentModel, setStudentModel] = useState<StudentModelState>(
    createInitialStudentModelState(),
  );
  const [selectedLearnerId, setSelectedLearnerId] = useState<string | null>(
    null,
  );
  const [studentRoster, setStudentRoster] = useState<LearnerProfile[]>([]);
  const [learnerProfile, setLearnerProfile] = useState<LearnerProfile | null>(
    null,
  );
  const [profileDraft, setProfileDraft] = useState({
    displayName: "",
    cohort: "",
  });
  const [teacherSecret, setTeacherSecret] = useState<string | null>(null);
  const [teacherPasswordDraft, setTeacherPasswordDraft] = useState("");
  const [teacherCohort, setTeacherCohort] = useState("Turma Inicial");
  const [studentCreateDraft, setStudentCreateDraft] = useState({
    displayName: "",
    cohort: "Turma Inicial",
  });
  const [cohortDashboard, setCohortDashboard] = useState<CohortDashboard | null>(
    null,
  );
  const [recentEvents, setRecentEvents] = useState<LearnerEventRecord[]>([]);
  const [tab, setTab] = useState<Tab>("lesson");
  const [practicalIdx, setPracticalIdx] = useState(0);
  const [recentUnlock, setRecentUnlock] = useState<{
    next: NodeId | null;
    unlockedBy: NodeId;
  } | null>(null);
  const [dashboardRefreshTick, setDashboardRefreshTick] = useState(0);
  const previousActiveRef = useRef<NodeId>("A");
  const masterySnapshotRef = useRef<Record<NodeId, number>>(
    { ...EMPTY_MASTERY_SNAPSHOT },
  );

  function resetStudentSessionState() {
    masterySnapshotRef.current = { ...EMPTY_MASTERY_SNAPSHOT };
    previousActiveRef.current = "A";
    setActive("A");
    setTab("lesson");
    setPracticalIdx(0);
    setStudentModel(createInitialStudentModelState());
    setRecentUnlock(null);
    setSaveState("idle");
    setServerSyncState("idle");
  }

  async function refreshStudentRoster(preferredLearnerId?: string) {
    setRosterState("loading");

    const { students } = await loadStudentRoster({
      data: {},
    });

    setStudentRoster(students);
    setRosterState("ready");

    if (students.length === 0) {
      setSelectedLearnerId(null);
      setLearnerProfile(null);
      setProfileDraft({ displayName: "", cohort: "" });
      clearStoredStudentLearnerId();
      return students;
    }

    const targetLearnerId =
      preferredLearnerId ??
      selectedLearnerId ??
      getStoredStudentLearnerId() ??
      students[0].learnerId;
    const preferredStudent =
      students.find((student) => student.learnerId === targetLearnerId) ??
      students[0];

    setSelectedLearnerId(preferredStudent.learnerId);
    setStoredStudentLearnerId(preferredStudent.learnerId);

    if (!teacherSecret || preferredLearnerId) {
      setTeacherCohort(preferredStudent.cohort);
    }

    setStudentCreateDraft((current) => ({
      ...current,
      cohort: preferredStudent.cohort,
    }));

    return students;
  }

  useEffect(() => {
    const storedTeacherSecret = getStoredTeacherSecret();
    const storedStudentId = getStoredStudentLearnerId();
    if (storedTeacherSecret) {
      setTeacherSecret(storedTeacherSecret);
      setTeacherAuthState("ready");
    }
    if (storedStudentId) {
      setSelectedLearnerId(storedStudentId);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;

    let cancelled = false;

    async function loadRoster() {
      try {
        if (cancelled) return;
        await refreshStudentRoster();
      } catch (error) {
        console.error("Falha ao carregar roster de alunos.", error);
        if (!cancelled) setRosterState("error");
      }
    }

    void loadRoster();

    return () => {
      cancelled = true;
    };
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated) return;

    if (!selectedLearnerId) {
      setSessionReady(false);
      setLearnerProfile(null);
      setRecentEvents([]);
      setProfileState("idle");
      setEventsState("idle");
      resetStudentSessionState();
      return;
    }

    let cancelled = false;
    setProfileState("loading");
    setEventsState("loading");
    setSessionReady(false);
    resetStudentSessionState();

    async function loadSelectedStudentSession() {
      try {
        const localSnapshot = loadITSProgress(selectedLearnerId);
        if (localSnapshot) {
          applySnapshot(localSnapshot);
        }

        const [{ profile }, { snapshot }, { events }] = await Promise.all([
          bootstrapLearnerProfile({
            data: { learnerId: selectedLearnerId },
          }),
          loadLearnerProgress({
            data: { learnerId: selectedLearnerId },
          }),
          loadLearnerEvents({
            data: { learnerId: selectedLearnerId, limit: 24 },
          }),
        ]);

        if (cancelled) return;

        const localSavedAt = localSnapshot
          ? Date.parse(localSnapshot.savedAt)
          : Number.NEGATIVE_INFINITY;
        const serverSavedAt = snapshot
          ? Date.parse(snapshot.savedAt)
          : Number.NEGATIVE_INFINITY;

        if (snapshot && (!localSnapshot || serverSavedAt > localSavedAt)) {
          applySnapshot(snapshot);
          saveITSProgress(snapshot, selectedLearnerId);
        } else if (!localSnapshot) {
          resetStudentSessionState();
        }

        setLearnerProfile(profile);
        setProfileDraft({
          displayName: profile.displayName,
          cohort: profile.cohort,
        });
        setRecentEvents(events);
        setServerSyncState("synced");
        setProfileState("idle");
        setEventsState("ready");
        setSessionReady(true);
        setStoredStudentLearnerId(selectedLearnerId);
      } catch (error) {
        console.error("Falha ao carregar sessão do aluno.", error);
        if (!cancelled) {
          setProfileState("error");
          setEventsState("error");
          setServerSyncState("error");
        }
      }
    }

    void loadSelectedStudentSession();

    return () => {
      cancelled = true;
    };
  }, [hydrated, selectedLearnerId]);

  useEffect(() => {
    if (!hydrated || !sessionReady) return;

    if (previousActiveRef.current !== active) {
      setTab("lesson");
      setPracticalIdx(0);
      previousActiveRef.current = active;
    }
  }, [active, hydrated]);

  useEffect(() => {
    if (!hydrated || !sessionReady || !selectedLearnerId) return;

    const snapshot = createSnapshot();

    saveITSProgress(snapshot, selectedLearnerId);
    setSaveState("saved");

    const timeoutId = window.setTimeout(() => {
      setSaveState("idle");
    }, 1800);

    return () => window.clearTimeout(timeoutId);
  }, [active, hydrated, practicalIdx, selectedLearnerId, sessionReady, studentModel, tab, view]);

  useEffect(() => {
    if (!hydrated || !sessionReady || !selectedLearnerId) return;

    const snapshot = createSnapshot();
    setServerSyncState("syncing");

    const timeoutId = window.setTimeout(() => {
      void saveLearnerProgress({
        data: {
          learnerId: selectedLearnerId,
          snapshot,
        },
      })
        .then(() => {
          setServerSyncState("synced");
          setDashboardRefreshTick((current) => current + 1);
        })
        .catch((error) => {
          console.error(
            "Falha ao sincronizar progresso com o servidor.",
            error,
          );
          setServerSyncState("error");
        });
    }, 600);

    return () => window.clearTimeout(timeoutId);
  }, [active, hydrated, practicalIdx, selectedLearnerId, sessionReady, studentModel, tab, view]);

  useEffect(() => {
    if (view !== "teacher" || !teacherSecret || !teacherCohort) return;

    let cancelled = false;
    setDashboardState("loading");

    async function refreshDashboard() {
      try {
        const { dashboard } = await loadCohortDashboard({
          data: { cohort: teacherCohort, teacherPassword: teacherSecret },
        });

        if (cancelled) return;

        setCohortDashboard(dashboard);
        setDashboardState("ready");
      } catch (error) {
        console.error("Falha ao carregar dados da turma.", error);
        if (!cancelled) setDashboardState("error");
      }
    }

    void refreshDashboard();

    return () => {
      cancelled = true;
    };
  }, [dashboardRefreshTick, teacherCohort, teacherSecret, view]);

  const node = DOMAIN_NODES.find((n) => n.id === active)!;
  const {
    content,
    lessonState,
    nodeMastered,
    nodeProf,
    practicalCompletedCount,
    theoryCompletedCount,
    total,
  } = getNodeProgressSummary(studentModel, active);
  const practical: PracticalChallenge =
    content.practicals[practicalIdx] ?? content.practicals[0];
  const nextNode = useMemo(() => {
    const id = nextNodeId(active);
    return id ? (DOMAIN_NODES.find((item) => item.id === id) ?? null) : null;
  }, [active]);

  const nextLocked = nextNode
    ? !isUnlocked(nextNode.id, studentModel.proficiency)
    : false;
  const nextRemaining = nextNode ? remainingToUnlock(total) : 0;

  const overall = useMemo(() => {
    const sum = DOMAIN_NODES.reduce(
      (acc, currentNode) =>
        acc + totalProficiency(studentModel.proficiency[currentNode.id]),
      0,
    );
    return Math.round(sum / DOMAIN_NODES.length);
  }, [studentModel.proficiency]);

  useEffect(() => {
    const previous = masterySnapshotRef.current;
    let unlockEvent: { next: NodeId | null; unlockedBy: NodeId } | null = null;

    for (const domainNode of DOMAIN_NODES) {
      const currentTotal = totalProficiency(
        studentModel.proficiency[domainNode.id],
      );
      const previousTotal = previous[domainNode.id] ?? 0;

      if (
        previousTotal < UNLOCK_THRESHOLD &&
        currentTotal >= UNLOCK_THRESHOLD
      ) {
        unlockEvent = {
          next: nextNodeId(domainNode.id),
          unlockedBy: domainNode.id,
        };
      }

      previous[domainNode.id] = currentTotal;
    }

    if (!unlockEvent) return;

    setRecentUnlock(unlockEvent);

    if (unlockEvent.next) {
      const unlockedNode = DOMAIN_NODES.find(
        (currentNode) => currentNode.id === unlockEvent.next,
      );
      toast.success(`Nó ${unlockEvent.unlockedBy} dominado`, {
        description: `${unlockedNode?.title ?? "Próximo módulo"} foi desbloqueado para você.`,
      });
      return;
    }

    toast.success("Domínio completo", {
      description:
        "Você concluiu todos os módulos disponíveis do GitTutor nesta versão.",
    });
  }, [studentModel.proficiency]);

  function handleLessonProgress(readCount: number, sectionTotal: number) {
    setStudentModel((current) =>
      applyLessonProgress(current, active, readCount, sectionTotal),
    );
  }

  function handleLessonComplete() {
    setStudentModel((current) => applyLessonCompletion(current, active));
    recordEvent({
      type: "lesson_completed",
      nodeId: active,
      metadata: { lessonCompleted: true },
    });
    toast.message("Material concluído", {
      description: `Você revisou as seções do nó ${active}. Agora vale seguir para teoria e prática.`,
    });
  }

  function handleQuizAnswer(
    questionId: string,
    correct: boolean,
    firstTry: boolean,
  ) {
    if (!correct) return;
    const result = applyTheoryAnswer(
      studentModel,
      active,
      questionId,
      firstTry,
    );
    if (result.gain <= 0) return;
    setStudentModel(result.nextState);
    recordEvent({
      type: "theory_answered",
      nodeId: active,
      questionId,
      metadata: {
        correct,
        firstTry,
        gain: Number(result.gain.toFixed(2)),
      },
    });

    if (theoryCompletedCount + 1 === content.quiz.length) {
      toast.success("Teoria concluída", {
        description: `Você completou a avaliação teórica de ${node.title}.`,
      });
    }
  }

  function handlePracticalSolved(hintsUsed: number) {
    const result = applyPracticalCompletion(
      studentModel,
      active,
      practical,
      hintsUsed,
    );

    if (!result.improved || result.delta <= 0) {
      toast.message("Missão já registrada", {
        description:
          "Você já tem uma pontuação igual ou melhor neste cenário. Tente reduzir o uso de dicas para evoluir.",
      });
      return;
    }

    setStudentModel(result.nextState);
    recordEvent({
      type: "practical_solved",
      nodeId: active,
      challengeId: practical.id,
      metadata: {
        hintsUsed,
        delta: Number(result.delta.toFixed(2)),
        firstCompletion: result.firstCompletion,
      },
    });

    toast.success(
      result.firstCompletion
        ? `Missão ${practical.id} concluída`
        : `Pontuação da missão ${practical.id} melhorada`,
      {
        description: `Proficiência prática atualizada em ${Math.round(result.delta)} pontos percentuais.`,
      },
    );
  }

  function handleBug(bug: string) {
    setStudentModel((current) => applyBugEvent(current, active, bug));
    recordEvent({
      type: "bug_triggered",
      bugId: bug,
      nodeId: active,
      challengeId: practical.id,
      metadata: { bug },
    });
  }

  function handleHintDrawn(_idx: number) {
    setStudentModel((current) => applyHintEvent(current, practical.id));
    recordEvent({
      type: "hint_revealed",
      nodeId: active,
      challengeId: practical.id,
      metadata: { hintIndex: _idx + 1 },
    });
  }

  function handleAttemptStart(trigger: "load" | "reset") {
    recordEvent({
      type: "practical_attempt_started",
      nodeId: active,
      challengeId: practical.id,
      metadata: { trigger },
    });
  }

  function goToNextNode() {
    if (!nextNode || nextLocked) return;
    setActive(nextNode.id);
    setTab("lesson");
    setRecentUnlock(null);
  }

  function resetProgress() {
    const confirmed = window.confirm(
      "Tem certeza que deseja reiniciar todo o progresso salvo neste navegador?",
    );
    if (!confirmed) return;

    clearITSProgress(selectedLearnerId ?? undefined);
    resetStudentSessionState();
    setView("student");

    toast.success("Progresso reiniciado", {
      description:
        "O GitTutor voltou ao estado inicial neste navegador. Você pode começar a trilha novamente.",
    });
  }

  function createSnapshot(): ITSProgressSnapshot {
    return {
      version: 1,
      savedAt: new Date().toISOString(),
      view,
      active,
      tab,
      practicalIdx,
      proficiency: studentModel.proficiency,
      theoryScores: studentModel.theoryScores,
      lessonCompleted: studentModel.lessonCompleted,
      lessonProgress: studentModel.lessonProgress,
      challengeScores: studentModel.challengeScores,
      stats: studentModel.stats,
    };
  }

  function applySnapshot(snapshot: ITSProgressSnapshot) {
    setView(snapshot.view);
    setActive(snapshot.active);
    setTab(snapshot.tab);
    setPracticalIdx(snapshot.practicalIdx ?? 0);
    const restoredModel = hydrateStudentModelState(snapshot);
    setStudentModel(restoredModel);
    masterySnapshotRef.current = buildMasterySnapshot(restoredModel);
    previousActiveRef.current = snapshot.active;
  }

  const missionItems = buildMissionItems(studentModel, active);

  const nodeMissionComplete = missionItems.every(
    (mission) => mission.status === "completed",
  );
  const profileDirty =
    learnerProfile !== null &&
    (learnerProfile.displayName !== profileDraft.displayName ||
      learnerProfile.cohort !== profileDraft.cohort);
  const teacherProficiency = cohortDashboard?.proficiency ?? studentModel.proficiency;
  const teacherStats = cohortDashboard?.stats ?? studentModel.stats;
  const teacherClassSize = cohortDashboard?.classSize ?? 0;
  const teacherActiveLearners = cohortDashboard?.activeLearners ?? 0;
  const teacherCohortLabel = cohortDashboard?.cohort ?? teacherCohort;
  const teacherLearners = cohortDashboard?.learners ?? [];
  const teacherMissionFriction = cohortDashboard?.missionFriction ?? [];
  const teacherStuckLearners = cohortDashboard?.stuckLearners ?? [];
  const availableCohorts = useMemo(
    () => [...new Set(studentRoster.map((student) => student.cohort))].sort(),
    [studentRoster],
  );
  const adaptivePlan = useMemo(
    () =>
      buildAdaptiveCoachPlan({
        activeNode: active,
        recentEvents,
        state: studentModel,
      }),
    [active, recentEvents, studentModel],
  );

  async function handleProfileSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedLearnerId) return;

    const displayName = profileDraft.displayName.trim();
    const cohort = profileDraft.cohort.trim();

    if (displayName.length < 2 || cohort.length < 2) {
      toast.error("Perfil incompleto", {
        description:
          "Informe um nome e uma turma com pelo menos 2 caracteres para salvar.",
      });
      return;
    }

    setProfileState("saving");

    try {
      const { profile } = await updateLearnerProfile({
        data: {
          learnerId: selectedLearnerId,
          displayName,
          cohort,
        },
      });

      await refreshStudentRoster(profile.learnerId);
      setLearnerProfile(profile);
      setProfileDraft({
        displayName: profile.displayName,
        cohort: profile.cohort,
      });
      setTeacherCohort(profile.cohort);
      setProfileState("saved");
      setDashboardRefreshTick((current) => current + 1);

      window.setTimeout(() => {
        setProfileState((current) => (current === "saved" ? "idle" : current));
      }, 1800);

      toast.success("Perfil atualizado", {
        description:
          "Seu progresso agora fica associado a este nome e a esta turma no banco local.",
      });
    } catch (error) {
      console.error("Falha ao salvar perfil do aluno.", error);
      setProfileState("error");
      toast.error("Não foi possível salvar o perfil", {
        description:
          "O progresso continua localmente, mas os dados de identificação não foram atualizados no servidor.",
      });
    }
  }

  async function handleTeacherLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const password = teacherPasswordDraft.trim();
    if (password.length < 4) {
      toast.error("Senha muito curta", {
        description: "Informe a senha do professor para abrir o painel.",
      });
      return;
    }

    setTeacherAuthState("authenticating");

    try {
      await authenticateTeacher({
        data: { password },
      });

      setTeacherSecret(password);
      setStoredTeacherSecret(password);
      setTeacherPasswordDraft("");
      setTeacherAuthState("ready");
      setDashboardRefreshTick((current) => current + 1);

      toast.success("Modo professor liberado", {
        description:
          "O painel da turma e o cadastro de novos alunos já estão disponíveis.",
      });
    } catch (error) {
      console.error("Falha ao autenticar professor.", error);
      setTeacherSecret(null);
      clearStoredTeacherSecret();
      setTeacherAuthState("error");
      toast.error("Senha inválida", {
        description:
          "Revise a senha do professor para acessar o diagnóstico da turma.",
      });
    }
  }

  function handleTeacherLogout() {
    setTeacherSecret(null);
    setTeacherPasswordDraft("");
    setTeacherAuthState("idle");
    setDashboardState("idle");
    setCohortDashboard(null);
    clearStoredTeacherSecret();
    setView("student");

    toast.message("Modo professor encerrado", {
      description: "Voltamos para a experiência do aluno neste navegador.",
    });
  }

  function handleStudentSwitch(nextLearnerId: string) {
    const nextStudent = studentRoster.find(
      (student) => student.learnerId === nextLearnerId,
    );

    setSelectedLearnerId(nextLearnerId);
    setStoredStudentLearnerId(nextLearnerId);

    if (nextStudent) {
      setTeacherCohort(nextStudent.cohort);
      setStudentCreateDraft((current) => ({
        ...current,
        cohort: nextStudent.cohort,
      }));
    }
  }

  async function handleRegisterStudent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!teacherSecret) {
      toast.error("Acesso restrito", {
        description: "Entre como professor antes de cadastrar novos alunos.",
      });
      return;
    }

    const displayName = studentCreateDraft.displayName.trim();
    const cohort = studentCreateDraft.cohort.trim();

    if (displayName.length < 2 || cohort.length < 2) {
      toast.error("Cadastro incompleto", {
        description:
          "Informe nome e turma com pelo menos 2 caracteres para criar o aluno.",
      });
      return;
    }

    setStudentCreateState("saving");

    try {
      const { profile } = await registerStudent({
        data: {
          displayName,
          cohort,
          teacherPassword: teacherSecret,
        },
      });

      await refreshStudentRoster(profile.learnerId);
      setStudentCreateDraft({
        displayName: "",
        cohort: profile.cohort,
      });
      setTeacherCohort(profile.cohort);
      setStudentCreateState("saved");
      setDashboardRefreshTick((current) => current + 1);

      window.setTimeout(() => {
        setStudentCreateState((current) =>
          current === "saved" ? "idle" : current,
        );
      }, 1800);

      toast.success("Aluno cadastrado", {
        description: `${profile.displayName} agora já pode usar o GitTutor com o perfil criado.`,
      });
    } catch (error) {
      console.error("Falha ao cadastrar aluno.", error);
      setStudentCreateState("error");
      toast.error("Não foi possível cadastrar o aluno", {
        description:
          "Confira a senha do professor e tente novamente em alguns instantes.",
      });
    }
  }

  function recordEvent(
    input: Omit<LearnerEventInput, "learnerId">,
  ) {
    if (!selectedLearnerId) return;

    const occurredAt = input.occurredAt ?? new Date().toISOString();
    const optimisticEvent: LearnerEventRecord = {
      id: `temp-${occurredAt}-${Math.random().toString(36).slice(2, 8)}`,
      learnerId: selectedLearnerId,
      type: input.type,
      nodeId: input.nodeId ?? null,
      challengeId: input.challengeId ?? null,
      questionId: input.questionId ?? null,
      bugId: input.bugId ?? null,
      occurredAt,
      metadata: input.metadata ?? {},
    };

    setRecentEvents((current) => [optimisticEvent, ...current].slice(0, 24));

    void saveLearnerEvent({
      data: {
        learnerId: selectedLearnerId,
        occurredAt,
        ...input,
      },
    })
      .then(() => {
        setEventsState("ready");
        setDashboardRefreshTick((current) => current + 1);
      })
      .catch((error) => {
        console.error("Falha ao registrar evento pedagógico.", error);
        setEventsState("error");
      });
  }

  function handleAdaptiveAction() {
    if (nodeMastered && nextNode && !nextLocked) {
      goToNextNode();
      return;
    }

    if (adaptivePlan.targetTab === "practical" && adaptivePlan.recommendedChallengeId) {
      const nextPracticalIdx = content.practicals.findIndex(
        (challenge) => challenge.id === adaptivePlan.recommendedChallengeId,
      );

      if (nextPracticalIdx >= 0) {
        setPracticalIdx(nextPracticalIdx);
      }
    }

    setTab(adaptivePlan.targetTab);
  }

  return (
    <div className="min-h-screen">
      <Header overall={overall} view={view} onView={setView} />

      {view === "teacher" ? (
        <main className="mx-auto max-w-[1400px] px-4 pb-12 pt-6">
          {!teacherSecret ? (
            <TeacherAccessCard
              passwordValue={teacherPasswordDraft}
              state={teacherAuthState}
              onPasswordChange={setTeacherPasswordDraft}
              onSubmit={handleTeacherLogin}
            />
          ) : (
            <div className="space-y-5">
              <TeacherControlBar
                cohorts={availableCohorts}
                currentCohort={teacherCohort}
                dashboardState={dashboardState}
                teacherActiveLearners={teacherActiveLearners}
                teacherClassSize={teacherClassSize}
                teacherCohortLabel={teacherCohortLabel}
                onCohortChange={setTeacherCohort}
                onLogout={handleTeacherLogout}
              />

              <StudentRegistryCard
                rosterState={rosterState}
                state={studentCreateState}
                students={studentRoster}
                value={studentCreateDraft}
                onChange={setStudentCreateDraft}
                onSubmit={handleRegisterStudent}
              />

              <div className="glass-panel rounded-2xl p-6">
                <TeacherDashboard
                  activeLearners={teacherActiveLearners}
                  classSize={teacherClassSize}
                  cohort={teacherCohortLabel}
                  learners={teacherLearners}
                  missionFriction={teacherMissionFriction}
                  proficiency={teacherProficiency}
                  stats={teacherStats}
                  stuckLearners={teacherStuckLearners}
                />
              </div>
            </div>
          )}
        </main>
      ) : (
        <main className="mx-auto grid max-w-[1400px] grid-cols-1 gap-5 px-4 pb-12 pt-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <DomainGraph
            active={active}
            onSelect={setActive}
            proficiency={studentModel.proficiency}
          />

          <section className="flex flex-col gap-5">
            <LearnerIdentityCard
              cohortValue={profileDraft.cohort}
              displayNameValue={profileDraft.displayName}
              learnerId={selectedLearnerId}
              profileDirty={profileDirty}
              profileState={profileState}
              rosterState={rosterState}
              selectedLearnerId={selectedLearnerId}
              serverSyncState={serverSyncState}
              students={studentRoster}
              onCohortChange={(value) => {
                setProfileState("idle");
                setProfileDraft((current) => ({ ...current, cohort: value }));
              }}
              onDisplayNameChange={(value) => {
                setProfileState("idle");
                setProfileDraft((current) => ({
                  ...current,
                  displayName: value,
                }));
              }}
              onLearnerChange={handleStudentSwitch}
              onSubmit={handleProfileSave}
            />

            {!selectedLearnerId ? (
              <div className="glass-panel rounded-2xl p-6 text-sm text-muted-foreground">
                Nenhum aluno foi encontrado. Entre no modo professor para criar o
                primeiro cadastro.
              </div>
            ) : (
              <>
                <div className="glass-panel rounded-2xl p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        <Sparkles className="h-3.5 w-3.5 text-primary" />
                        Nó {node.id} · {node.title}
                      </div>
                      <h1 className="mt-1 text-2xl font-bold tracking-tight">
                        {node.title}
                      </h1>
                      <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                        {node.description}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {node.commands.map((command) => (
                          <code
                            key={command}
                            className="rounded-md border border-border bg-card/60 px-2 py-0.5 font-mono text-[11px] text-primary"
                          >
                            {command}
                          </code>
                        ))}
                      </div>
                    </div>

                    <ProficiencyDial
                      theory={nodeProf.theory}
                      practical={nodeProf.practical}
                      total={total}
                    />
                  </div>
                </div>

                <AdaptiveCoachCard
                  eventsState={eventsState}
                  onAct={handleAdaptiveAction}
                  plan={adaptivePlan}
                />

                <MissionBoard
                  activeNode={node}
                  hydrated={hydrated}
                  mastered={nodeMastered}
                  missionItems={missionItems}
                  nodeMissionComplete={nodeMissionComplete}
                  nextLocked={nextLocked}
                  nextNode={nextNode}
                  nextRemaining={nextRemaining}
                  onResetProgress={resetProgress}
                  onGoNext={goToNextNode}
                  recentUnlock={recentUnlock}
                  saveState={saveState}
                  serverSyncState={serverSyncState}
                  total={total}
                />

                <div className="flex items-center gap-1 rounded-xl border border-border bg-card/40 p-1">
                  <TabBtn
                    active={tab === "lesson"}
                    icon={<Lightbulb className="h-4 w-4" />}
                    label="Aprender"
                    meta={
                      studentModel.lessonCompleted[active]
                        ? "100%"
                        : `${Math.round(
                            (lessonState.readCount /
                              Math.max(
                                1,
                                lessonState.total ||
                                  content.lesson.sections.length,
                              )) *
                              100,
                          )}%`
                    }
                    onClick={() => setTab("lesson")}
                  />
                  <TabBtn
                    active={tab === "theory"}
                    icon={<BookOpen className="h-4 w-4" />}
                    label="Teoria"
                    meta={`${Math.round(nodeProf.theory)}%`}
                    onClick={() => setTab("theory")}
                  />
                  <TabBtn
                    active={tab === "practical"}
                    icon={<Terminal className="h-4 w-4" />}
                    label="Prática"
                    meta={`${Math.round(nodeProf.practical)}%`}
                    onClick={() => setTab("practical")}
                  />
                </div>

                <div className="glass-panel min-h-[520px] rounded-2xl p-6">
                  {tab === "lesson" && (
                    <LessonView
                      lesson={content.lesson}
                      nodeId={active}
                      onAdvance={() => setTab("theory")}
                      onComplete={handleLessonComplete}
                      onProgressChange={handleLessonProgress}
                      preferredSectionId={adaptivePlan.suggestedSectionId}
                    />
                  )}
                  {tab === "theory" && (
                    <TheoryQuiz
                      questions={content.quiz}
                      onAnswered={handleQuizAnswer}
                    />
                  )}
                  {tab === "practical" && (
                    <div className="flex flex-col gap-4">
                      {content.practicals.length > 1 && (
                        <ChallengePicker
                          active={practicalIdx}
                          challenges={content.practicals}
                          onChange={setPracticalIdx}
                          solvedMap={Object.fromEntries(
                            content.practicals.map((challenge) => [
                              challenge.id,
                              studentModel.challengeScores[challenge.id] !==
                                undefined,
                            ]),
                          )}
                        />
                      )}
                      <TerminalSimulator
                        challenge={practical}
                        onAttemptStart={handleAttemptStart}
                        onSolved={handlePracticalSolved}
                        onBug={handleBug}
                        onHintDrawn={handleHintDrawn}
                      />
                    </div>
                  )}
                </div>

                <PedagogyFooter />
              </>
            )}
          </section>
        </main>
      )}
    </div>
  );
}

function Header({
  overall,
  view,
  onView,
}: {
  overall: number;
  view: View;
  onView: (view: View) => void;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-border/60 bg-background/70 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-4 py-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <GitBranch className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight">GitTutor</div>
            <div className="text-[11px] text-muted-foreground">
              Sistema Tutor Inteligente · Fundamentos do Git
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden items-center gap-2 sm:flex">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <GraduationCap className="h-4 w-4" />
              Proficiência
            </div>
            <div className="h-2 w-32 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-success transition-all"
                style={{ width: `${overall}%` }}
              />
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums">
              {overall}%
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-border bg-card/60 p-0.5">
            <ViewBtn
              active={view === "student"}
              icon={<GraduationCap className="h-3.5 w-3.5" />}
              onClick={() => onView("student")}
            >
              Aluno
            </ViewBtn>
            <ViewBtn
              active={view === "teacher"}
              icon={<Users className="h-3.5 w-3.5" />}
              onClick={() => onView("teacher")}
            >
              Professor
            </ViewBtn>
          </div>
        </div>
      </div>
    </header>
  );
}

function ViewBtn({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      className={cn(
        "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition",
        active
          ? "bg-primary text-primary-foreground"
          : "text-muted-foreground hover:text-foreground",
      )}
      onClick={onClick}
    >
      {icon}
      {children}
    </button>
  );
}

function AdaptiveCoachCard({
  eventsState,
  onAct,
  plan,
}: {
  eventsState: "idle" | "loading" | "ready" | "error";
  onAct: () => void;
  plan: ReturnType<typeof buildAdaptiveCoachPlan>;
}) {
  const tone =
    plan.tone === "warning"
      ? "border-warning/30 bg-warning/10"
      : plan.tone === "success"
        ? "border-success/30 bg-success/10"
        : "border-primary/30 bg-primary/10";
  const actionTone =
    plan.tone === "warning"
      ? "bg-warning text-foreground hover:opacity-90"
      : plan.tone === "success"
        ? "bg-success text-foreground hover:opacity-90"
        : "bg-primary text-primary-foreground hover:bg-primary/90";

  return (
    <div className={cn("rounded-2xl border p-5", tone)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <Brain className="h-3.5 w-3.5" />
            Próximo melhor passo
          </div>
          <h2 className="mt-1 text-lg font-semibold">{plan.title}</h2>
          <p className="mt-1 max-w-3xl text-sm text-foreground/90">
            {plan.summary}
          </p>
        </div>
        <button
          className={cn(
            "inline-flex items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold transition",
            actionTone,
          )}
          onClick={onAct}
          type="button"
        >
          {plan.actionLabel}
        </button>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_320px]">
        <div className="rounded-xl border border-border/60 bg-background/40 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Leitura pedagógica
          </div>
          <p className="mt-2 text-sm leading-relaxed text-foreground/90">
            {plan.rationale}
          </p>
          {plan.suggestedSectionTitle && (
            <p className="mt-3 text-xs text-muted-foreground">
              Revisão sugerida: <strong>{plan.suggestedSectionTitle}</strong>
            </p>
          )}
          {plan.blockingBug && (
            <p className="mt-1 text-xs text-muted-foreground">
              Erro em foco: <strong>{getBugLabel(plan.blockingBug)}</strong>
            </p>
          )}
          {plan.recommendedChallengeId && (
            <p className="mt-1 text-xs text-muted-foreground">
              Missão sugerida: <strong>{plan.recommendedChallengeId}</strong>
            </p>
          )}
        </div>

        <div className="rounded-xl border border-border/60 bg-background/40 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Mini plano de recuperação
          </div>
          <div className="mt-2 space-y-2">
            {plan.checklist.map((item) => (
              <div key={item} className="flex items-start gap-2 text-sm text-foreground/90">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>{item}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[11px] text-muted-foreground">
            {eventsState === "loading"
              ? "Atualizando sinais recentes do aluno..."
              : eventsState === "error"
                ? "Os eventos recentes falharam ao carregar; o plano usa o estado atual disponível."
                : "O plano combina progresso atual e histórico recente de interação."}
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div className="rounded-xl border border-border/60 bg-background/40 p-4">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <Target className="h-3.5 w-3.5 text-primary" />
            Trilha de recuperação
          </div>
          <div className="mt-3 space-y-3">
            {plan.recoveryTrack.map((step) => (
              <div
                key={`${step.status}-${step.title}`}
                className={cn(
                  "rounded-lg border px-3 py-2",
                  step.status === "current"
                    ? "border-primary/30 bg-primary/8"
                    : step.status === "next"
                      ? "border-warning/20 bg-warning/8"
                      : "border-border bg-card/30",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-semibold">{step.title}</div>
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    {step.status === "current"
                      ? "agora"
                      : step.status === "next"
                        ? "depois"
                        : "consolidação"}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {step.detail}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-border/60 bg-background/40 p-4">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Revisão espaçada
          </div>
          <div className="mt-3 space-y-3">
            {plan.spacedReview.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Nenhuma revisão breve foi priorizada agora. O foco atual está no avanço direto do nó.
              </p>
            ) : (
              plan.spacedReview.map((review) => (
                <div
                  key={`${review.nodeId}-${review.title}`}
                  className="rounded-lg border border-border bg-card/30 px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-semibold">{review.title}</div>
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      {review.dueLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {review.reason}
                  </p>
                  {review.sectionTitle && (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Seção sugerida: <strong>{review.sectionTitle}</strong>
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-border/60 bg-background/40 p-4">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <Terminal className="h-3.5 w-3.5 text-primary" />
            Sequência de missões
          </div>
          <div className="mt-3 space-y-3">
            {plan.missionSequence.map((mission) => (
              <div
                key={`${mission.nodeId}-${mission.challengeId}`}
                className={cn(
                  "rounded-lg border px-3 py-2",
                  mission.recommended
                    ? "border-primary/30 bg-primary/8"
                    : "border-border bg-card/30",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-semibold">{mission.challengeId}</div>
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    {mission.difficulty}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {mission.reason}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Nó {mission.nodeId} {mission.recommended ? "· prioridade atual" : "· revisão opcional"}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function TeacherAccessCard({
  passwordValue,
  state,
  onPasswordChange,
  onSubmit,
}: {
  passwordValue: string;
  state: "idle" | "authenticating" | "ready" | "error";
  onPasswordChange: (value: string) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form className="glass-panel mx-auto max-w-xl rounded-2xl p-6" onSubmit={onSubmit}>
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
        <Lock className="h-3.5 w-3.5" />
        Acesso do professor
      </div>
      <h2 className="mt-1 text-xl font-semibold">
        Entre para visualizar a turma e cadastrar alunos
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Esta versao simples usa uma senha local do professor para liberar o
        painel pedagogico. Para testes locais, a senha padrao eh
        <code className="ml-1 rounded bg-card/60 px-1.5 py-0.5 font-mono text-xs text-primary">
          professor123
        </code>
        .
      </p>

      <label className="mt-5 block space-y-1.5">
        <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Senha do professor
        </span>
        <Input
          onChange={(event) => onPasswordChange(event.target.value)}
          placeholder="Digite a senha"
          type="password"
          value={passwordValue}
        />
      </label>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-muted-foreground">
          {state === "authenticating"
            ? "Validando credenciais..."
            : state === "error"
              ? "Senha incorreta. Tente novamente."
              : "O acesso do professor fica salvo localmente neste navegador."}
        </div>
        <button
          className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
          disabled={state === "authenticating"}
          type="submit"
        >
          {state === "authenticating" ? "Entrando..." : "Entrar como professor"}
        </button>
      </div>
    </form>
  );
}

function TeacherControlBar({
  cohorts,
  currentCohort,
  dashboardState,
  teacherActiveLearners,
  teacherClassSize,
  teacherCohortLabel,
  onCohortChange,
  onLogout,
}: {
  cohorts: string[];
  currentCohort: string;
  dashboardState: "idle" | "loading" | "ready" | "error";
  teacherActiveLearners: number;
  teacherClassSize: number;
  teacherCohortLabel: string;
  onCohortChange: (value: string) => void;
  onLogout: () => void;
}) {
  const availableOptions = cohorts.includes(currentCohort)
    ? cohorts
    : [currentCohort, ...cohorts];

  return (
    <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-border bg-card/40 px-5 py-4">
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-primary">
          Turma observada
        </div>
        <div className="mt-1 text-lg font-semibold">{teacherCohortLabel}</div>
        <div className="mt-1 text-xs text-muted-foreground">
          {teacherActiveLearners} aluno
          {teacherActiveLearners !== 1 ? "s ativos" : " ativo"} com progresso
          sincronizado em {teacherClassSize} cadastro
          {teacherClassSize !== 1 ? "s" : ""}.
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="space-y-1.5">
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Cohort
          </span>
          <select
            className="h-10 min-w-[180px] rounded-xl border border-border bg-background/70 px-3 text-sm outline-none transition focus:border-primary"
            onChange={(event) => onCohortChange(event.target.value)}
            value={currentCohort}
          >
            {availableOptions.map((cohort) => (
              <option key={cohort} value={cohort}>
                {cohort}
              </option>
            ))}
          </select>
        </label>

        <div className="pb-2 text-xs text-muted-foreground">
          {dashboardState === "loading"
            ? "Atualizando painel da turma..."
            : dashboardState === "error"
              ? "Falha ao atualizar a turma agora."
              : "Painel alimentado pelo SQLite local."}
        </div>

        <button
          className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-card/60 px-4 text-sm font-semibold transition hover:bg-card"
          onClick={onLogout}
          type="button"
        >
          Sair do modo professor
        </button>
      </div>
    </div>
  );
}

function StudentRegistryCard({
  rosterState,
  state,
  students,
  value,
  onChange,
  onSubmit,
}: {
  rosterState: "idle" | "loading" | "ready" | "error";
  state: "idle" | "saving" | "saved" | "error";
  students: LearnerProfile[];
  value: {
    displayName: string;
    cohort: string;
  };
  onChange: React.Dispatch<
    React.SetStateAction<{
      displayName: string;
      cohort: string;
    }>
  >;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form className="glass-panel rounded-2xl p-5" onSubmit={onSubmit}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <Users className="h-3.5 w-3.5" />
            Cadastro de alunos
          </div>
          <h2 className="mt-1 text-lg font-semibold">
            Criar perfis simples para a turma
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Cada aluno recebe um `learnerId` interno e pode ser escolhido no
            modo aluno para continuar as missões.
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card/40 px-3 py-2 text-right">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Alunos registrados
          </div>
          <div className="text-lg font-semibold">{students.length}</div>
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <label className="space-y-1.5">
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Nome do aluno
          </span>
          <Input
            maxLength={48}
            onChange={(event) =>
              onChange((current) => ({
                ...current,
                displayName: event.target.value,
              }))
            }
            placeholder="Ex.: Maria Oliveira"
            value={value.displayName}
          />
        </label>

        <label className="space-y-1.5">
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Turma
          </span>
          <Input
            maxLength={48}
            onChange={(event) =>
              onChange((current) => ({
                ...current,
                cohort: event.target.value,
              }))
            }
            placeholder="Ex.: IAED 2026.1"
            value={value.cohort}
          />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-muted-foreground">
          {state === "saving"
            ? "Criando novo aluno no banco..."
            : state === "saved"
              ? "Aluno criado com sucesso."
              : state === "error"
                ? "Nao foi possivel concluir o cadastro."
                : rosterState === "loading"
                  ? "Atualizando lista de alunos..."
                  : "Use nomes reais ou apelidos da turma para facilitar os testes."}
        </div>
        <button
          className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
          disabled={state === "saving"}
          type="submit"
        >
          {state === "saving" ? "Cadastrando..." : "Cadastrar aluno"}
        </button>
      </div>
    </form>
  );
}

function MissionBoard({
  activeNode,
  hydrated,
  mastered,
  missionItems,
  nodeMissionComplete,
  nextLocked,
  nextNode,
  nextRemaining,
  onResetProgress,
  onGoNext,
  recentUnlock,
  saveState,
  serverSyncState,
  total,
}: {
  activeNode: (typeof DOMAIN_NODES)[number];
  hydrated: boolean;
  mastered: boolean;
  missionItems: Array<{
    id: string;
    title: string;
    description: string;
    meta: string;
    status: MissionStatus;
  }>;
  nodeMissionComplete: boolean;
  nextLocked: boolean;
  nextNode: (typeof DOMAIN_NODES)[number] | null;
  nextRemaining: number;
  onResetProgress: () => void;
  onGoNext: () => void;
  recentUnlock: { next: NodeId | null; unlockedBy: NodeId } | null;
  saveState: "idle" | "saved";
  serverSyncState: "idle" | "syncing" | "synced" | "error";
  total: number;
}) {
  const allDone = missionItems.every((item) => item.status === "completed");

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_320px]">
      <div className="glass-panel rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
              <Target className="h-3.5 w-3.5" />
              Plano do nó
            </div>
            <h2 className="mt-1 text-lg font-semibold">
              O que falta para dominar {activeNode.title}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Complete estudo, teoria e prática. A proficiência do nó precisa
              chegar a pelo menos {UNLOCK_THRESHOLD}% para abrir o próximo
              módulo.
            </p>
          </div>
          <span
            className={cn(
              "inline-flex rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wider",
              nodeMissionComplete
                ? "bg-success/15 text-success"
                : "bg-primary/10 text-primary",
            )}
          >
            {nodeMissionComplete ? "Missões concluídas" : "Missões em aberto"}
          </span>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {missionItems.map((item) => (
            <MissionCard key={item.id} {...item} />
          ))}
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
          <Sparkles className="h-3.5 w-3.5" />
          Desbloqueio
        </div>
        <h2 className="mt-1 text-lg font-semibold">
          {nextNode ? `Rumo a ${nextNode.title}` : "Trilha concluída"}
        </h2>

        <div className="mt-4 rounded-xl border border-border bg-card/40 p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs uppercase tracking-wider text-muted-foreground">
              Proficiência atual
            </span>
            <span className="font-mono text-lg font-bold tabular-nums">
              {total}%
            </span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full transition-all",
                mastered ? "bg-success" : "bg-primary",
              )}
              style={{ width: `${Math.min(total, 100)}%` }}
            />
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            {nextNode
              ? nextLocked
                ? `Faltam ${nextRemaining}% de proficiência total para desbloquear ${nextNode.title}.`
                : `${nextNode.title} já está disponível. Você pode avançar quando quiser.`
              : "Não há novos módulos após este. Você concluiu a trilha atual."}
          </p>
        </div>

        {recentUnlock?.unlockedBy === activeNode.id && recentUnlock.next && (
          <div className="mt-4 rounded-xl border border-success/30 bg-success/10 p-4 text-sm text-foreground/90">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-success">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Novo módulo liberado
            </div>
            <p className="mt-1">
              Você já pode seguir para o próximo conteúdo sem perder o progresso
              deste nó.
            </p>
          </div>
        )}

        <button
          className={cn(
            "mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition",
            nextNode && !nextLocked
              ? "bg-primary text-primary-foreground hover:bg-primary/90"
              : "cursor-not-allowed border border-border bg-card/50 text-muted-foreground",
          )}
          disabled={!nextNode || nextLocked}
          onClick={onGoNext}
        >
          {nextNode ? (
            <>
              {nextLocked ? (
                <Lock className="h-4 w-4" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
              {nextLocked
                ? `Bloqueado até ${UNLOCK_THRESHOLD}%`
                : `Ir para ${nextNode.title}`}
            </>
          ) : (
            <>
              <CheckCircle2 className="h-4 w-4" />
              Trilha concluída
            </>
          )}
        </button>

        {!allDone && (
          <p className="mt-3 text-xs text-muted-foreground">
            Dica: concluir as três frentes do nó deixa o avanço mais previsível
            e reduz o risco de travar nos cenários seguintes.
          </p>
        )}

        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="text-[11px] text-muted-foreground">
            {hydrated
              ? saveState === "saved"
                ? serverSyncState === "synced"
                  ? "Progresso salvo e sincronizado com o servidor."
                  : serverSyncState === "syncing"
                    ? "Progresso salvo no navegador e sincronizando..."
                    : serverSyncState === "error"
                      ? "Progresso salvo no navegador, mas a sincronização falhou."
                      : "Progresso salvo neste navegador."
                : "Seu progresso continua sendo salvo automaticamente."
              : "Carregando progresso salvo..."}
          </div>
          <button
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card/50 px-3 py-1.5 text-[11px] font-medium text-muted-foreground transition hover:bg-card hover:text-foreground"
            onClick={onResetProgress}
            type="button"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Recomeçar
          </button>
        </div>
      </div>
    </div>
  );
}

function MissionCard({
  title,
  description,
  meta,
  status,
}: {
  title: string;
  description: string;
  meta: string;
  status: MissionStatus;
}) {
  const tone =
    status === "completed"
      ? "border-success/30 bg-success/10"
      : status === "in_progress"
        ? "border-primary/30 bg-primary/10"
        : status === "locked"
          ? "border-border bg-card/30"
          : "border-border bg-card/40";

  const statusLabel =
    status === "completed"
      ? "Concluída"
      : status === "in_progress"
        ? "Em andamento"
        : status === "locked"
          ? "Bloqueada"
          : "Disponível";

  return (
    <div className={cn("rounded-xl border p-4", tone)}>
      <div className="flex items-center justify-between gap-2">
        <div className="text-sm font-semibold">{title}</div>
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
            status === "completed"
              ? "bg-success/20 text-success"
              : status === "in_progress"
                ? "bg-primary/20 text-primary"
                : "bg-muted text-muted-foreground",
          )}
        >
          {statusLabel}
        </span>
      </div>
      <div className="mt-2 text-xs font-mono uppercase tracking-wider text-muted-foreground">
        {meta}
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {description}
      </p>
    </div>
  );
}

function LearnerIdentityCard({
  learnerId,
  displayNameValue,
  cohortValue,
  profileDirty,
  profileState,
  rosterState,
  selectedLearnerId,
  serverSyncState,
  students,
  onDisplayNameChange,
  onCohortChange,
  onLearnerChange,
  onSubmit,
}: {
  learnerId: string | null;
  displayNameValue: string;
  cohortValue: string;
  profileDirty: boolean;
  profileState: "idle" | "loading" | "saving" | "saved" | "error";
  rosterState: "idle" | "loading" | "ready" | "error";
  selectedLearnerId: string | null;
  serverSyncState: "idle" | "syncing" | "synced" | "error";
  students: LearnerProfile[];
  onDisplayNameChange: (value: string) => void;
  onCohortChange: (value: string) => void;
  onLearnerChange: (learnerId: string) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
  const shortId = learnerId ? learnerId.slice(-8).toUpperCase() : "--------";

  return (
    <form className="glass-panel rounded-2xl p-5" onSubmit={onSubmit}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <GraduationCap className="h-3.5 w-3.5" />
            Identidade do aluno
          </div>
          <h2 className="mt-1 text-lg font-semibold">
            Perfil usado para concluir missões
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Escolha um aluno cadastrado e associe o progresso local a um nome e
            a uma turma para facilitar o acompanhamento.
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card/40 px-3 py-2 text-right">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
            ID local
          </div>
          <div className="font-mono text-xs font-semibold">{shortId}</div>
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <label className="space-y-1.5 md:col-span-3">
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Aluno ativo
          </span>
          <select
            className="h-10 w-full rounded-xl border border-border bg-background/70 px-3 text-sm outline-none transition focus:border-primary"
            disabled={students.length === 0}
            onChange={(event) => onLearnerChange(event.target.value)}
            value={selectedLearnerId ?? ""}
          >
            {students.length === 0 ? (
              <option value="">Nenhum aluno cadastrado</option>
            ) : (
              students.map((student) => (
                <option key={student.learnerId} value={student.learnerId}>
                  {student.displayName} · {student.cohort}
                </option>
              ))
            )}
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Nome exibido
          </span>
          <Input
            disabled={!learnerId}
            maxLength={48}
            onChange={(event) => onDisplayNameChange(event.target.value)}
            placeholder="Ex.: Pedro Santos"
            value={displayNameValue}
          />
        </label>

        <label className="space-y-1.5">
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Turma
          </span>
          <Input
            disabled={!learnerId}
            maxLength={48}
            onChange={(event) => onCohortChange(event.target.value)}
            placeholder="Ex.: IAED 2026.1"
            value={cohortValue}
          />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-muted-foreground">
          {rosterState === "loading"
            ? "Carregando alunos cadastrados..."
            : rosterState === "error"
              ? "Falha ao carregar os alunos do banco local."
              : profileState === "loading"
            ? "Carregando identidade do aluno..."
            : profileState === "saving"
              ? "Salvando perfil no SQLite..."
              : profileState === "saved"
                ? "Perfil salvo com sucesso."
                : profileState === "error"
                  ? "Falha ao salvar o perfil no servidor."
                  : serverSyncState === "synced"
                    ? "Perfil pronto e progresso sincronizado."
                    : "Você pode ajustar nome e turma quando quiser."}
        </div>

        <button
          className={cn(
            "inline-flex items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold transition",
            profileDirty
              ? "bg-primary text-primary-foreground hover:bg-primary/90"
              : "cursor-not-allowed border border-border bg-card/50 text-muted-foreground",
          )}
          disabled={
            !learnerId ||
            !profileDirty ||
            profileState === "loading" ||
            profileState === "saving"
          }
          type="submit"
        >
          {profileState === "saving" ? "Salvando..." : "Salvar perfil"}
        </button>
      </div>
    </form>
  );
}

function ChallengePicker({
  challenges,
  active,
  solvedMap,
  onChange,
}: {
  challenges: PracticalChallenge[];
  active: number;
  solvedMap: Record<string, boolean>;
  onChange: (index: number) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {challenges.map((challenge, index) => {
        const solved = solvedMap[challenge.id];
        const isActive = index === active;
        const disaster = challenge.difficulty === "desastre";

        return (
          <button
            key={challenge.id}
            className={cn(
              "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs transition",
              isActive
                ? "border-primary/60 bg-primary/10 text-foreground"
                : "border-border bg-card/40 text-muted-foreground hover:border-primary/30 hover:text-foreground",
            )}
            onClick={() => onChange(index)}
          >
            {disaster && (
              <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
            )}
            <span className="font-mono text-[10px] opacity-70">
              {challenge.id}
            </span>
            <span className="font-medium">{challenge.brief}</span>
            {solved && (
              <span className="rounded bg-success/15 px-1.5 py-0.5 text-[9px] font-bold text-success">
                resolvido
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function TabBtn({
  icon,
  label,
  meta,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  meta: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={cn(
        "flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition",
        active
          ? "bg-primary text-primary-foreground shadow-sm"
          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
      )}
      onClick={onClick}
    >
      {icon}
      <span>{label}</span>
      <span
        className={cn(
          "rounded-md px-1.5 py-0.5 font-mono text-[10px] tabular-nums",
          active
            ? "bg-black/15 text-primary-foreground"
            : "bg-muted text-muted-foreground",
        )}
      >
        {meta}
      </span>
    </button>
  );
}

function ProficiencyDial({
  theory,
  practical,
  total,
}: {
  theory: number;
  practical: number;
  total: number;
}) {
  const mastered = total >= UNLOCK_THRESHOLD;

  return (
    <div className="flex shrink-0 items-center gap-4 rounded-xl border border-border bg-background/60 p-3">
      <div className="relative h-20 w-20">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 36 36">
          <circle
            cx="18"
            cy="18"
            fill="none"
            r="15.9155"
            stroke="var(--color-muted)"
            strokeWidth="3"
          />
          <circle
            cx="18"
            cy="18"
            fill="none"
            r="15.9155"
            stroke={mastered ? "var(--color-success)" : "var(--color-primary)"}
            strokeDasharray={`${total} 100`}
            strokeLinecap="round"
            strokeWidth="3"
            className="transition-all duration-500"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-lg font-bold tabular-nums">
            {total}
          </span>
          <span className="text-[9px] uppercase tracking-wider text-muted-foreground">
            total
          </span>
        </div>
      </div>
      <div className="space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-3">
          <span className="text-muted-foreground">Teoria</span>
          <span className="font-mono tabular-nums">
            {Math.round(theory)}%{" "}
            <span className="text-muted-foreground/60">
              ·{Math.round(THEORY_WEIGHT * 100)}%
            </span>
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-muted-foreground">Prática</span>
          <span className="font-mono tabular-nums">
            {Math.round(practical)}%{" "}
            <span className="text-muted-foreground/60">
              ·{Math.round(PRACTICAL_WEIGHT * 100)}%
            </span>
          </span>
        </div>
        <div
          className={cn(
            "mt-2 inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold",
            mastered
              ? "bg-success/15 text-success"
              : "bg-primary/10 text-primary",
          )}
        >
          {mastered ? "Nó dominado" : `Meta ${UNLOCK_THRESHOLD}%`}
        </div>
      </div>
    </div>
  );
}

function PedagogyFooter() {
  const items = [
    {
      body: "Sem 'colar' a sequência: o sistema valida o estado final do repositório, como um instrutor humano faria.",
      icon: Brain,
      title: "Validação por estado",
    },
    {
      body: "Cada cartão revelado reduz a proficiência prática recebida naquele cenário — incentivo a tentar antes de pedir ajuda.",
      icon: Lightbulb,
      title: "Dicas progressivas",
    },
    {
      body: "Estados pré-configurados, como históricos independentes, reproduzem desafios que aparecem no uso real do Git.",
      icon: Terminal,
      title: "Cenários de desastre",
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {items.map((item) => (
        <div
          key={item.title}
          className="rounded-xl border border-border bg-card/40 p-4"
        >
          <item.icon className="h-4 w-4 text-primary" />
          <div className="mt-2 text-xs font-semibold uppercase tracking-wider">
            {item.title}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {item.body}
          </p>
        </div>
      ))}
    </div>
  );
}
