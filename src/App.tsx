import { useCallback, useEffect, useState } from 'react';
import {
  FilePlus2,
  FolderOpen,
  Layers,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  RotateCcw,
  Settings,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  AnalysisResult,
  AppStep,
  ChatMessage,
  ExportFormat,
  GeneratedTestPaper,
  GenerationStage,
  SavedDriveFile,
  TestConfig,
  TestQuestion,
  ToastNotice,
  UploadedSourceFile,
} from './types';
import {
  DriveAuthError,
  deleteDriveFile,
  downloadDriveFile,
  ensureDriveFolder,
  initAuth,
  listSavedDriveTests,
  logoutUser,
  mapAuthErrorMessage,
  reconnectDriveToken,
  resetUserPassword,
  signInWithEmail,
  signInWithGoogleDrive,
  signUpWithEmail,
  updateUserPassword,
  uploadBlobToDrive,
} from './utils/authDrive';
import {
  analyzeStudyMaterial,
  editExamPaperWithAi,
  fetchProviderStatus,
  generateExamPaper,
  regenerateSingleQuestion,
} from './utils/aiClient';
import { generateExportBlob, triggerBlobDownload } from './utils/exporters';
import {
  buildStructuredFilename,
  getExportMimeType,
  suggestTimeAllowed,
} from './utils/testHelpers';
import { TopBar } from './components/TopBar';
import { SignedOutLanding } from './components/SignedOutLanding';
import { AuthModal } from './components/AuthModal';
import { DashboardView } from './components/DashboardView';
import { AnalyzeStage } from './components/AnalyzeStage';
import { ConfigureStage } from './components/ConfigureStage';
import { PreviewStage } from './components/PreviewStage';
import { PreviousTestsView } from './components/PreviousTestsView';
import { SettingsView } from './components/SettingsView';
import { Toast } from './components/Toast';

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

const INITIAL_ASSISTANT_MESSAGE: ChatMessage = {
  id: 'welcome-msg',
  role: 'assistant',
  text: 'Upload textbook pages, PDFs, notes, or kids’ figure/activity books (Playgroup & Nursery to BS). I will detect the grade level, extract topics or visual activities, and calibrate your test paper automatically.',
  timestamp: nowTimeLabel(),
};

const DEFAULT_CONFIG: TestConfig = {
  schoolName: '',
  subjectName: '',
  className: 'Class 9',
  language: 'English',
  mcqCount: 10,
  mcqMarks: 1,
  mcqLength: 'Short',
  shortCount: 5,
  shortMarks: 3,
  shortLength: 'Short',
  longCount: 3,
  longMarks: 8,
  longLength: 'Medium',
  difficulty: 'Mixed',
  exportFormat: 'pdf',
  includeAnswerKey: true,
  timeAllowed: '1 Hour 30 Minutes',
  examDate: new Date().toISOString().slice(0, 10),
  customInstructions: '',
};

export default function App() {
  // Auth & Drive State
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [localMode, setLocalMode] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup'>('login');
  const [authModalError, setAuthModalError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [driveFolderId, setDriveFolderId] = useState<string | null>(null);
  const [driveNeedsReconnect, setDriveNeedsReconnect] = useState(false);

  // Previous Tests State
  const [savedFiles, setSavedFiles] = useState<SavedDriveFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [connectingDrive, setConnectingDrive] = useState(false);

  // App Workflow State
  const [step, setStep] = useState<AppStep>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [configuredProviders, setConfiguredProviders] = useState<number | null>(null);
  const [totalProviders, setTotalProviders] = useState<number>(5);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_ASSISTANT_MESSAGE]);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedSourceFile[]>([]);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const [config, setConfig] = useState<TestConfig>(DEFAULT_CONFIG);
  const [genStage, setGenStage] = useState<GenerationStage>('idle');
  const [isGenerating, setIsGenerating] = useState(false);

  const [paper, setPaper] = useState<GeneratedTestPaper | null>(null);
  const [previousPaperSnapshot, setPreviousPaperSnapshot] =
    useState<GeneratedTestPaper | null>(null);
  const [isAiEditing, setIsAiEditing] = useState(false);
  const [lastAiSummary, setLastAiSummary] = useState<string | null>(null);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('pdf');
  const [isExporting, setIsExporting] = useState(false);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [lastSavedLink, setLastSavedLink] = useState<{
    name: string;
    webViewLink?: string;
  } | null>(null);

  const [toast, setToast] = useState<ToastNotice | null>(null);

  const showToast = useCallback(
    (
      tone: ToastNotice['tone'],
      message: string,
      linkUrl?: string,
      linkLabel?: string
    ) => {
      setToast({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tone,
        message,
        linkUrl,
        linkLabel,
      });
    },
    []
  );

  useEffect(() => {
    if (!toast || toast.tone === 'error') return;
    const timer = setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
    }, 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Load Drive folder + saved test listing
  const refreshDriveWorkspace = useCallback(
    async (token: string, uid: string) => {
      setLoadingFiles(true);
      setDriveError(null);
      try {
        const folderId = await ensureDriveFolder(token, uid);
        setDriveFolderId(folderId);
        setDriveNeedsReconnect(false);
        const list = await listSavedDriveTests(token, folderId);
        setSavedFiles(list);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          setDriveNeedsReconnect(true);
          setDriveError(err.message);
        } else {
          setDriveError(
            err instanceof Error ? err.message : 'Unable to sync Google Drive files.'
          );
        }
      } finally {
        setLoadingFiles(false);
      }
    },
    []
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setAccessToken(null);
        setDriveFolderId(null);
        setSavedFiles([]);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    let active = true;
    fetchProviderStatus()
      .then((list) => {
        if (!active) return;
        setTotalProviders(list.length || 5);
        setConfiguredProviders(list.filter((p) => p.configured).length);
      })
      .catch(() => {
        // leave null gracefully
      });
    return () => {
      active = false;
    };
  }, []);

  const handleOpenAuthModal = (mode: 'login' | 'signup' = 'login') => {
    setAuthModalMode(mode);
    setAuthModalError(null);
    setAuthNotice(null);
    setAuthModalOpen(true);
  };

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    setAuthModalError(null);
    try {
      const result = await signInWithGoogleDrive();
      setUser(result.user);
      setAccessToken(result.accessToken);
      setNeedsAuth(false);
      setLocalMode(false);
      setDriveNeedsReconnect(false);
      setAuthModalOpen(false);
      showToast('success', 'Signed in with Google and connected Drive.');
      await refreshDriveWorkspace(result.accessToken, result.user.uid);
    } catch (err) {
      const msg = mapAuthErrorMessage(err);
      setAuthModalError(msg);
      setAuthNotice(msg);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleEmailLogin = async (email: string, password: string) => {
    setAuthModalError(null);
    try {
      const result = await signInWithEmail(email, password);
      setUser(result.user);
      setAccessToken(null);
      setDriveFolderId(null);
      setSavedFiles([]);
      setNeedsAuth(false);
      setLocalMode(false);
      setDriveNeedsReconnect(false);
      setAuthModalOpen(false);
      showToast(
        'success',
        'Signed in successfully. Use Connect Drive anytime to archive exams in Google Drive.'
      );
    } catch (err) {
      const msg = mapAuthErrorMessage(err);
      setAuthModalError(msg);
      throw new Error(msg);
    }
  };

  const handleEmailSignup = async (params: {
    name?: string;
    email: string;
    password: string;
  }) => {
    setAuthModalError(null);
    try {
      const result = await signUpWithEmail(params);
      setUser(result.user);
      setAccessToken(null);
      setDriveFolderId(null);
      setSavedFiles([]);
      setNeedsAuth(false);
      setLocalMode(false);
      setDriveNeedsReconnect(false);
      setAuthModalOpen(false);
      showToast('success', 'Account created! You can now generate and export exams.');
    } catch (err) {
      const msg = mapAuthErrorMessage(err);
      setAuthModalError(msg);
      throw new Error(msg);
    }
  };

  const handleForgotPassword = async (email: string) => {
    try {
      await resetUserPassword(email);
    } catch (err) {
      throw new Error(mapAuthErrorMessage(err));
    }
  };

  const handleContinueLocal = () => {
    setLocalMode(true);
    setAuthModalOpen(false);
    setAuthNotice(null);
    showToast(
      'info',
      'Guest mode active. Exams will download directly to your device.'
    );
  };

  const handleReconnectDrive = async () => {
    setConnectingDrive(true);
    try {
      const result = await reconnectDriveToken();
      setUser(result.user);
      setAccessToken(result.accessToken);
      setNeedsAuth(false);
      setLocalMode(false);
      setDriveNeedsReconnect(false);
      showToast('success', 'Google Drive connected.');
      await refreshDriveWorkspace(result.accessToken, result.user.uid);
    } catch (err) {
      showToast('error', mapAuthErrorMessage(err));
    } finally {
      setConnectingDrive(false);
    }
  };

  const handleUpdatePassword = async (newPassword: string) => {
    try {
      await updateUserPassword(newPassword);
      showToast('success', 'Password updated successfully.');
    } catch (err) {
      throw new Error(mapAuthErrorMessage(err));
    }
  };

  const handleSignOut = async () => {
    if (user) {
      await logoutUser();
    }
    setUser(null);
    setAccessToken(null);
    setDriveFolderId(null);
    setSavedFiles([]);
    setLocalMode(false);
    setNeedsAuth(true);
    setMobileMenuOpen(false);
    setStep('dashboard');
  };

  const navigateTo = (next: AppStep) => {
    setMobileMenuOpen(false);
    setStep(next);
  };

  const handleOpenSavedTests = () => {
    navigateTo('history');
    if (accessToken && user) {
      void refreshDriveWorkspace(accessToken, user.uid);
    }
  };

  const handleResetDraftAndStart = () => {
    setUploadedFiles((prev) => {
      for (const f of prev) {
        if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
      }
      return [];
    });
    setMessages([{ ...INITIAL_ASSISTANT_MESSAGE, timestamp: nowTimeLabel() }]);
    setAnalysis(null);
    setPaper(null);
    setPreviousPaperSnapshot(null);
    setLastAiSummary(null);
    setLastSavedLink(null);
    setGenStage('idle');
    setConfig({ ...DEFAULT_CONFIG, examDate: new Date().toISOString().slice(0, 10) });
    navigateTo('analyze');
  };

  const handleContinueDraft = () => {
    if (paper) {
      navigateTo('preview');
    } else if (analysis) {
      navigateTo('configure');
    } else {
      navigateTo('analyze');
    }
  };

  const handleEnterGenerator = () => {
    if (paper) {
      navigateTo('preview');
    } else if (analysis) {
      navigateTo('configure');
    } else {
      navigateTo('analyze');
    }
  };

  // Screen 1: Analysis submit
  const handleSendPrompt = async (promptText: string) => {
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: promptText || 'Analyze these uploaded study materials for my exam.',
      timestamp: nowTimeLabel(),
      files: uploadedFiles.map((f) => ({
        name: f.name,
        kind: f.kind,
        size: f.size,
        previewUrl: f.previewUrl,
      })),
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsAnalyzing(true);

    try {
      const result = await analyzeStudyMaterial({
        files: uploadedFiles,
        prompt: promptText,
      });
      setAnalysis(result);
      setConfig((prev) => ({
        ...prev,
        subjectName: prev.subjectName || result.detectedSubject,
        className: result.detectedClass || prev.className,
        language: result.languageGuess || prev.language,
      }));
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: 'assistant',
          text: result.summary,
          timestamp: nowTimeLabel(),
          analysis: result,
        },
      ]);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Analysis failed. Please try again.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: msg,
          timestamp: nowTimeLabel(),
          isError: true,
        },
      ]);
      showToast('error', msg);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleUpdateAnalysis = (updated: AnalysisResult) => {
    setAnalysis(updated);
    setMessages((prev) =>
      prev.map((m) => (m.analysis ? { ...m, analysis: updated } : m))
    );
  };

  const handleProceedToSetup = () => {
    if (analysis) {
      setConfig((prev) => ({
        ...prev,
        subjectName: prev.subjectName || analysis.detectedSubject,
        className: prev.className || analysis.detectedClass,
        language: prev.language || analysis.languageGuess,
        timeAllowed:
          prev.timeAllowed ||
          suggestTimeAllowed({
            mcqCount: prev.mcqCount,
            shortCount: prev.shortCount,
            longCount: prev.longCount,
          }),
      }));
    }
    setStep('configure');
  };

  // Screen 2: Generate exam paper
  const handleGenerateTest = async () => {
    setIsGenerating(true);
    setGenStage('analyzing');
    setLastSavedLink(null);

    try {
      await new Promise((r) => setTimeout(r, 250));
      setGenStage('generating');

      const generated = await generateExamPaper({
        config,
        analysis: analysis || {
          detectedSubject: config.subjectName,
          detectedClass: config.className,
          chaptersOrTopics: [config.subjectName],
          summary: config.customInstructions || config.subjectName,
          languageGuess: config.language,
          confidenceNotes: '',
        },
        files: uploadedFiles,
      });

      setGenStage('formatting');
      await new Promise((r) => setTimeout(r, 200));

      setPaper(generated);
      setPreviousPaperSnapshot(null);
      setLastAiSummary(null);
      setExportFormat(config.exportFormat);
      setGenStage('done');
      setStep('preview');
      showToast('success', 'Exam paper generated. Review, edit, or export to save in Drive.');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not generate test paper.';
      showToast('error', msg);
      setGenStage('idle');
    } finally {
      setIsGenerating(false);
    }
  };

  // Screen 3: Single-question regenerate
  const handleRegenerateQuestion = async (target: TestQuestion) => {
    if (!paper) return;
    setRegeneratingId(target.id);
    try {
      const patch = await regenerateSingleQuestion({ paper, target });
      setPaper({
        ...paper,
        questions: paper.questions.map((q) =>
          q.id === target.id ? { ...q, ...patch } : q
        ),
      });
      showToast('success', 'Question regenerated.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to regenerate question.'
      );
    } finally {
      setRegeneratingId(null);
    }
  };

  // Screen 3: Edit whole exam paper with AI prompt
  const handleEditWithAi = async (instruction: string) => {
    if (!paper) return;
    setIsAiEditing(true);
    try {
      const snapshot = paper;
      const result = await editExamPaperWithAi({ paper, instruction });
      setPreviousPaperSnapshot(snapshot);
      setPaper(result.paper);
      setLastAiSummary(result.changeSummary);
      showToast('success', result.changeSummary);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Could not apply AI edit. Please try again.'
      );
    } finally {
      setIsAiEditing(false);
    }
  };

  const handleUndoAiEdit = () => {
    if (!previousPaperSnapshot) return;
    setPaper(previousPaperSnapshot);
    setPreviousPaperSnapshot(null);
    setLastAiSummary(null);
    showToast('info', 'Reverted to the previous version of your exam paper.');
  };

  // Screen 3: Export Blob + immediate download + auto-save to Google Drive
  const handleExportAndSave = async () => {
    if (!paper) return;
    setIsExporting(true);
    setLastSavedLink(null);

    try {
      const filename = buildStructuredFilename({
        className: paper.className,
        subjectName: paper.subjectName,
        schoolName: paper.schoolName,
        dateStr: paper.examDate,
        format: exportFormat,
      });
      const mimeType = getExportMimeType(exportFormat);
      const blob = await generateExportBlob(paper, exportFormat);

      // Trigger immediate browser download
      triggerBlobDownload(blob, filename);

      // Auto-upload exact same Blob to Google Drive when signed in
      if (!accessToken || !user) {
        showToast(
          'success',
          `Downloaded ${filename}. Connect Google Drive anytime to auto-save copies there.`
        );
        return;
      }

      const folderId =
        driveFolderId || (await ensureDriveFolder(accessToken, user.uid));
      setDriveFolderId(folderId);

      const uploaded = await uploadBlobToDrive({
        accessToken,
        folderId,
        filename,
        mimeType,
        blob,
      });

      setLastSavedLink({ name: uploaded.name, webViewLink: uploaded.webViewLink });
      showToast(
        'success',
        `Saved ${uploaded.name} to Google Drive.`,
        uploaded.webViewLink,
        'Open in Drive'
      );

      // Refresh Drive list so it immediately appears in Saved Tests
      const refreshed = await listSavedDriveTests(accessToken, folderId);
      setSavedFiles(refreshed);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setDriveNeedsReconnect(true);
        showToast(
          'error',
          'File downloaded, but your Drive session expired. Click Reconnect Drive to upload.'
        );
      } else {
        showToast(
          'error',
          err instanceof Error
            ? err.message
            : 'Export succeeded locally, but uploading to Drive failed.'
        );
      }
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadSaved = async (file: SavedDriveFile) => {
    if (!accessToken) {
      setDriveNeedsReconnect(true);
      showToast('error', 'Reconnect Google Drive to download saved files.');
      return;
    }
    try {
      await downloadDriveFile(accessToken, file.id, file.name);
      showToast('success', `Downloading ${file.name}`);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setDriveNeedsReconnect(true);
      }
      showToast('error', err instanceof Error ? err.message : 'Download failed.');
    }
  };

  const handleDeleteSaved = async (file: SavedDriveFile) => {
    if (!accessToken) {
      setDriveNeedsReconnect(true);
      return;
    }
    try {
      await deleteDriveFile(accessToken, file.id);
      setSavedFiles((prev) => prev.filter((item) => item.id !== file.id));
      showToast('success', `Deleted ${file.name} from Google Drive.`);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setDriveNeedsReconnect(true);
      }
      showToast('error', err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleRemoveUploadedFile = (fileId: string) => {
    setUploadedFiles((prev) => {
      const removed = prev.find((f) => f.id === fileId);
      if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl);
      return prev.filter((f) => f.id !== fileId);
    });
  };

  const isGeneratorActive = step === 'analyze' || step === 'configure' || step === 'preview';
  const wizardSteps: Array<{
    id: 'analyze' | 'configure' | 'preview';
    num: number;
    label: string;
    shortLabel: string;
    unlocked: boolean;
  }> = [
    { id: 'analyze', num: 1, label: 'Analyze Material', shortLabel: 'Analyze', unlocked: true },
    { id: 'configure', num: 2, label: 'Test Setup', shortLabel: 'Setup', unlocked: Boolean(analysis) },
    { id: 'preview', num: 3, label: 'Exam Paper', shortLabel: 'Paper', unlocked: Boolean(paper) },
  ];

  const userInitial = (user?.displayName || user?.email || 'U').charAt(0).toUpperCase();
  const userFirstName = user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || 'Guest';

  const renderSidebarLinks = () => (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-5">
      <div>
        <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Main Menu
        </p>
        <nav aria-label="Main navigation" className="mt-2 space-y-1">
          <button
            type="button"
            onClick={() => navigateTo('dashboard')}
            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-colors cursor-pointer ${
              step === 'dashboard'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-900/[0.05] hover:text-slate-900'
            }`}
          >
            <LayoutDashboard
              className={`h-4 w-4 shrink-0 ${step === 'dashboard' ? 'text-sky-300' : 'text-slate-500'}`}
              aria-hidden="true"
            />
            <span className="truncate flex-1">Dashboard</span>
          </button>

          <button
            type="button"
            onClick={handleEnterGenerator}
            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-colors cursor-pointer ${
              isGeneratorActive
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-900/[0.05] hover:text-slate-900'
            }`}
          >
            <FilePlus2
              className={`h-4 w-4 shrink-0 ${isGeneratorActive ? 'text-sky-300' : 'text-slate-500'}`}
              aria-hidden="true"
            />
            <span className="truncate flex-1">Generate New Test</span>
          </button>
        </nav>
      </div>

      <div>
        <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Archive &amp; System
        </p>
        <div className="mt-2 space-y-1">
          <button
            type="button"
            onClick={handleOpenSavedTests}
            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-colors cursor-pointer ${
              step === 'history'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-900/[0.05] hover:text-slate-900'
            }`}
          >
            <FolderOpen
              className={`h-4 w-4 shrink-0 ${step === 'history' ? 'text-sky-300' : 'text-slate-500'}`}
              aria-hidden="true"
            />
            <span className="truncate flex-1">Previous Tests</span>
            {user && accessToken ? (
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  step === 'history' ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {savedFiles.length}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={() => navigateTo('settings')}
            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-colors cursor-pointer ${
              step === 'settings'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-700 hover:bg-slate-900/[0.05] hover:text-slate-900'
            }`}
          >
            <Settings
              className={`h-4 w-4 shrink-0 ${step === 'settings' ? 'text-sky-300' : 'text-slate-500'}`}
              aria-hidden="true"
            />
            <span className="truncate flex-1">Settings</span>
          </button>
        </div>
      </div>
    </div>
  );

  const renderSidebarFooter = () => (
    <div className="border-t border-slate-900/[0.06] p-3">
      {user ? (
        <div className="flex items-center gap-2.5 rounded-lg px-1.5 py-1.5">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || user.email || 'Account'}
              className="h-8 w-8 rounded-lg object-cover border border-slate-900/[0.08] shrink-0"
              referrerPolicy="no-referrer"
            />
          ) : (
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-xs font-semibold text-white shrink-0"
              aria-hidden="true"
            >
              {userInitial}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-slate-900">
              {user.displayName || 'Account'}
            </p>
            <p className="truncate text-[11px] text-slate-500">
              {user.email || ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="water-orb inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 shrink-0 cursor-pointer"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-900/[0.09] bg-white/60 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-white hover:text-slate-900 transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Sign-In</span>
        </button>
      )}
    </div>
  );

  return (
    <div className="aqua-canvas">
      {isCheckingAuth ? (
        <main className="relative z-10 flex h-dvh items-center justify-center px-4">
          <div className="water-glass flex items-center gap-3 rounded-xl px-5 py-3 text-sm font-medium text-slate-800">
            <Loader2 className="h-4 w-4 animate-spin text-sky-700" aria-hidden="true" />
            <span>Checking Google session…</span>
          </div>
        </main>
      ) : !localMode && (needsAuth || !user) ? (
        <SignedOutLanding
          onOpenAuth={handleOpenAuthModal}
          onContinueGuest={handleContinueLocal}
          notice={authNotice}
        />
      ) : (
        <div className="relative z-10 flex min-h-dvh">
          {/* Desktop Executive Frosted Sidebar */}
          <aside className="no-print water-glass-bar hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col lg:sticky lg:top-0 lg:h-dvh border-r">
            <div className="flex h-14 items-center border-b border-slate-900/[0.06] px-3.5">
              <button
                type="button"
                onClick={() => navigateTo('dashboard')}
                className="flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-left transition-colors hover:bg-slate-900/[0.05] focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40 cursor-pointer"
                aria-label="Go to Dashboard"
                title="Go to Dashboard"
              >
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-white shadow-sm shrink-0"
                  aria-hidden="true"
                >
                  <Layers className="h-3.5 w-3.5" />
                </span>
                <span className="font-display text-[15px] font-semibold tracking-tight text-slate-900 whitespace-nowrap">
                  Clarity Test
                </span>
              </button>
            </div>
            {renderSidebarLinks()}
            {renderSidebarFooter()}
          </aside>

          {/* Mobile Slide-Over Navigation Drawer */}
          {mobileMenuOpen ? (
            <div
              className="no-print fixed inset-0 z-50 lg:hidden flex"
              role="dialog"
              aria-modal="true"
              aria-label="Navigation menu"
            >
              <div
                className="fixed inset-0 bg-slate-900/35 backdrop-blur-[2px]"
                onClick={() => setMobileMenuOpen(false)}
                aria-hidden="true"
              />
              <aside className="relative z-10 flex h-full w-72 max-w-[82vw] flex-col bg-white/95 backdrop-blur-2xl shadow-2xl border-r border-slate-900/[0.08]">
                <div className="flex h-14 items-center justify-between border-b border-slate-900/[0.06] px-4">
                  <button
                    type="button"
                    onClick={() => navigateTo('dashboard')}
                    className="flex items-center gap-2.5 rounded-lg px-1 py-1 cursor-pointer"
                  >
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-white shrink-0"
                      aria-hidden="true"
                    >
                      <Layers className="h-3.5 w-3.5" />
                    </span>
                    <span className="font-display text-[15px] font-semibold tracking-tight text-slate-900 whitespace-nowrap">
                      Clarity Test
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="water-orb inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 cursor-pointer"
                    aria-label="Close menu"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                {renderSidebarLinks()}
                {renderSidebarFooter()}
              </aside>
            </div>
          ) : null}

          {/* Main Column */}
          <div className="flex min-w-0 flex-1 flex-col">
            <TopBar
              step={step}
              user={user}
              hasDriveToken={Boolean(accessToken)}
              driveConnected={Boolean(driveFolderId && accessToken && !driveNeedsReconnect)}
              driveNeedsReconnect={driveNeedsReconnect}
              onGoHome={() => navigateTo('dashboard')}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              onReconnectDrive={() => void handleReconnectDrive()}
            />

            <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-5 pb-20 sm:px-6 sm:pt-7 sm:pb-24">
              {/* Strict Sequential 3-Step Paper Generator Bar */}
              {isGeneratorActive ? (
                <div className="no-print mx-auto mb-5 flex flex-wrap items-center justify-between gap-2.5 max-w-4xl">
                  <nav
                    aria-label="Test generation steps"
                    className="water-pill flex flex-1 min-w-[260px] items-center gap-1 rounded-xl p-1"
                  >
                    {wizardSteps.map((ws) => {
                      const active = step === ws.id;
                      const locked = !ws.unlocked;
                      return (
                        <button
                          key={ws.id}
                          type="button"
                          disabled={locked}
                          onClick={() => {
                            if (ws.unlocked) navigateTo(ws.id);
                          }}
                          title={
                            locked
                              ? ws.id === 'configure'
                                ? 'Analyze study material first to unlock Setup'
                                : 'Generate the paper in Setup first to unlock Preview'
                              : ws.label
                          }
                          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[11.5px] sm:text-xs font-semibold transition-all whitespace-nowrap ${
                            active
                              ? 'bg-slate-900 text-white shadow-xs cursor-default'
                              : locked
                                ? 'text-slate-400 cursor-not-allowed opacity-70'
                                : 'text-slate-700 hover:bg-slate-900/[0.05] hover:text-slate-900 cursor-pointer'
                          }`}
                        >
                          {locked ? (
                            <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                          ) : (
                            <span
                              className={`font-mono text-[10.5px] tabular-nums ${
                                active ? 'text-sky-300' : 'text-slate-400'
                              }`}
                            >
                              {ws.num}.
                            </span>
                          )}
                          <span className="hidden sm:inline">{ws.label}</span>
                          <span className="sm:hidden">{ws.shortLabel}</span>
                        </button>
                      );
                    })}
                  </nav>

                  {analysis || paper ? (
                    <button
                      type="button"
                      onClick={handleResetDraftAndStart}
                      className="water-btn-ghost inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-slate-700 shrink-0 cursor-pointer whitespace-nowrap"
                      title="Clear current draft and start a brand new test"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Start Over</span>
                    </button>
                  ) : null}
                </div>
              ) : null}

              {step === 'dashboard' ? (
                <DashboardView
                  userName={userFirstName}
                  driveConnected={Boolean(driveFolderId && accessToken && !driveNeedsReconnect)}
                  connectingDrive={connectingDrive}
                  savedFiles={savedFiles}
                  loadingFiles={loadingFiles}
                  configuredProviders={configuredProviders}
                  totalProviders={totalProviders}
                  hasActiveAnalysis={Boolean(analysis)}
                  analysis={analysis}
                  paper={paper}
                  onStartNewTest={handleResetDraftAndStart}
                  onContinueDraft={handleContinueDraft}
                  onConnectDrive={() => void handleReconnectDrive()}
                  onOpenPreviousTests={handleOpenSavedTests}
                  onOpenSettings={() => navigateTo('settings')}
                />
              ) : step === 'analyze' || (step === 'configure' && !analysis) ? (
                <AnalyzeStage
                  messages={messages}
                  files={uploadedFiles}
                  analysis={analysis}
                  isAnalyzing={isAnalyzing}
                  onAddFiles={(newFiles) =>
                    setUploadedFiles((prev) => [...prev, ...newFiles])
                  }
                  onRemoveFile={handleRemoveUploadedFile}
                  onSendPrompt={(prompt) => void handleSendPrompt(prompt)}
                  onUpdateAnalysis={handleUpdateAnalysis}
                  onProceedToSetup={handleProceedToSetup}
                  onNotifyError={(msg) => showToast('error', msg)}
                />
              ) : step === 'configure' && analysis ? (
                <ConfigureStage
                  config={config}
                  analysis={analysis}
                  stage={genStage}
                  isBusy={isGenerating}
                  onChange={setConfig}
                  onBack={() => navigateTo('analyze')}
                  onGenerate={() => void handleGenerateTest()}
                  onNotifyError={(msg) => showToast('error', msg)}
                />
              ) : step === 'preview' && paper ? (
                <PreviewStage
                  paper={paper}
                  exportFormat={exportFormat}
                  isExporting={isExporting}
                  isAiEditing={isAiEditing}
                  lastAiSummary={lastAiSummary}
                  canUndoAiEdit={Boolean(previousPaperSnapshot)}
                  regeneratingId={regeneratingId}
                  lastSavedLink={lastSavedLink}
                  onChangeFormat={setExportFormat}
                  onUpdatePaper={setPaper}
                  onRegenerateQuestion={(q) => void handleRegenerateQuestion(q)}
                  onEditWithAi={handleEditWithAi}
                  onUndoAiEdit={handleUndoAiEdit}
                  onExportAndSave={() => void handleExportAndSave()}
                  onBackToSetup={() => navigateTo('configure')}
                />
              ) : step === 'history' ? (
                <PreviousTestsView
                  driveConnected={Boolean(driveFolderId && accessToken)}
                  needsReconnect={driveNeedsReconnect}
                  connecting={connectingDrive}
                  files={savedFiles}
                  loading={loadingFiles}
                  error={driveError}
                  onConnectDrive={() => void handleReconnectDrive()}
                  onRefresh={() => {
                    if (accessToken && user) {
                      void refreshDriveWorkspace(accessToken, user.uid);
                    }
                  }}
                  onDownload={handleDownloadSaved}
                  onDelete={handleDeleteSaved}
                />
              ) : step === 'settings' ? (
                <SettingsView
                  user={user}
                  hasDriveToken={Boolean(accessToken)}
                  driveConnected={Boolean(driveFolderId && accessToken && !driveNeedsReconnect)}
                  connectingDrive={connectingDrive}
                  onConnectDrive={() => void handleReconnectDrive()}
                  onOpenAuth={() => handleOpenAuthModal('login')}
                  onUpdatePassword={handleUpdatePassword}
                />
              ) : null}
            </main>
          </div>
        </div>
      )}

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        isGoogleLoading={isSigningIn}
        externalError={authModalError}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthModalError(null);
        }}
        onGoogleSignIn={handleSignIn}
        onEmailLogin={handleEmailLogin}
        onEmailSignup={handleEmailSignup}
        onForgotPassword={handleForgotPassword}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
