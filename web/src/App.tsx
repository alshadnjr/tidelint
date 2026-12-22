import { useEffect, useMemo, useState } from "react";
import { BrowserRouter, Route, Routes, useNavigate } from "react-router-dom";
import { CommandPalette, ShortcutsDialog, type PaletteAction } from "./components/CommandPalette";
import { TopBar } from "./components/TopBar";
import { createRecipe, deleteRecipe, fetchRecipes } from "./lib/api";
import { BUILTIN_RECIPES } from "./lib/engine";
import type { HistoryEntry, ProblemGroup, Recipe, SettingsState, TableState, TransformStep } from "./lib/types";
import { AboutPage } from "./pages/AboutPage";
import { ApiDocsPage } from "./pages/ApiDocsPage";
import { LandingPage } from "./pages/LandingPage";
import { RecipesPage } from "./pages/RecipesPage";
import { SettingsPage } from "./pages/SettingsPage";
import { WorkspacePage } from "./pages/WorkspacePage";

const SETTINGS_KEY = "tidelint_settings_v1";
const RECIPES_KEY = "tidelint_custom_recipes_v1";

const DEFAULT_SETTINGS: SettingsState = {
  theme: "light",
  defaultMaskStrategy: "partial",
  maskPreviewByDefault: true,
  maxPreviewRows: 200,
  protectFormulas: true,
  customPiiRegex: "",
};

function loadSettings(): SettingsState {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadLocalRecipes(): Recipe[] {
  try {
    const raw = localStorage.getItem(RECIPES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function AppShell() {
  const navigate = useNavigate();
  const [settings, setSettings] = useState<SettingsState>(loadSettings);
  const [table, setTable] = useState<TableState | null>(null);
  const [originalRows, setOriginalRows] = useState<string[][] | null>(null);
  const [problems, setProblems] = useState<ProblemGroup[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [redoStack, setRedoStack] = useState<HistoryEntry[]>([]);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>(() => [...BUILTIN_RECIPES, ...loadLocalRecipes()]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [loadSampleSignal, setLoadSampleSignal] = useState(0);
  const [openExportSignal, setOpenExportSignal] = useState(0);
  const [openRecipeSignal, setOpenRecipeSignal] = useState(0);
  const [pendingRecipe, setPendingRecipe] = useState<TransformStep[] | null>(null);

  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(prefers-color-scheme: dark)").matches : false,
  );

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, []);

  const effectiveTheme: "light" | "dark" =
    settings.theme === "system" ? (systemDark ? "dark" : "light") : settings.theme;

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", effectiveTheme);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [effectiveTheme, settings]);

  useEffect(() => {
    fetchRecipes()
      .then((serverRecipes) => {
        if (Array.isArray(serverRecipes) && serverRecipes.length > 0) {
          setRecipes(serverRecipes);
        }
      })
      .catch(() => {
        // Offline / frontend-only fallback stays on built-in + localStorage recipes
      });
  }, []);

  // Global Cmd/Ctrl+K and ? shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        return;
      }
      const target = e.target as HTMLElement | null;
      const inInput = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT");
      if (!inInput && e.key === "?") {
        e.preventDefault();
        setShortcutsOpen((o) => !o);
      }
      if (e.key === "Escape") {
        setPaletteOpen(false);
        setShortcutsOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const saveRecipe = async (name: string, description: string, steps: TransformStep[]) => {
    try {
      const saved = await createRecipe({ name, description, steps });
      setRecipes((r) => [...r, saved]);
    } catch {
      const localRec: Recipe = {
        id: `local-${Date.now().toString(36)}`,
        name,
        description,
        steps,
        builtin: false,
        created_at: new Date().toISOString(),
      };
      setRecipes((r) => {
        const next = [...r, localRec];
        try {
          localStorage.setItem(RECIPES_KEY, JSON.stringify(next.filter((x) => !x.builtin)));
        } catch {
          // ignore
        }
        return next;
      });
    }
  };

  const removeRecipe = async (id: string) => {
    try {
      await deleteRecipe(id);
    } catch {
      // ignore if local-only
    }
    setRecipes((r) => {
      const next = r.filter((x) => x.id !== id);
      try {
        localStorage.setItem(RECIPES_KEY, JSON.stringify(next.filter((x) => !x.builtin)));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleTheme = () =>
    setSettings((s) => ({ ...s, theme: effectiveTheme === "dark" ? "light" : "dark" }));

  const triggerSample = () => {
    navigate("/app");
    setLoadSampleSignal((n) => n + 1);
  };

  const actions = useMemo<PaletteAction[]>(
    () => [
      { id: "nav-home", label: "Go to Landing page", group: "Navigate", run: () => navigate("/") },
      { id: "nav-app", label: "Go to Toolbox workspace", group: "Navigate", run: () => navigate("/app") },
      { id: "nav-recipes", label: "Go to Recipes", group: "Navigate", run: () => navigate("/recipes") },
      { id: "nav-api", label: "Go to API Docs", group: "Navigate", run: () => navigate("/api-docs") },
      { id: "nav-settings", label: "Go to Settings", group: "Navigate", run: () => navigate("/settings") },
      { id: "nav-about", label: "Go to About & Licenses", group: "Navigate", run: () => navigate("/about") },
      { id: "act-sample", label: "Load synthetic sample file", group: "Action", run: triggerSample },
      {
        id: "act-export",
        label: "Export cleaned file",
        group: "Action",
        run: () => { navigate("/app"); setOpenExportSignal((n) => n + 1); },
      },
      {
        id: "act-recipe",
        label: "Save steps as recipe",
        group: "Action",
        run: () => { navigate("/app"); setOpenRecipeSignal((n) => n + 1); },
      },
      { id: "act-theme", label: `Switch to ${effectiveTheme === "dark" ? "light" : "dark"} theme`, group: "Preference", run: toggleTheme },
      { id: "act-keys", label: "Show keyboard shortcuts", group: "Help", shortcut: "?", run: () => setShortcutsOpen(true) },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [effectiveTheme, navigate],
  );

  return (
    <div className="min-h-screen flex flex-col">
      <TopBar
        effectiveTheme={effectiveTheme}
        onToggleTheme={toggleTheme}
        onOpenPalette={() => setPaletteOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />
      <div className="flex-1">
        <Routes>
          <Route path="/" element={<LandingPage onTrySample={triggerSample} />} />
          <Route
            path="/app"
            element={
              <WorkspacePage
                table={table}
                setTable={setTable}
                originalRows={originalRows}
                setOriginalRows={setOriginalRows}
                problems={problems}
                setProblems={setProblems}
                history={history}
                setHistory={setHistory}
                redoStack={redoStack}
                setRedoStack={setRedoStack}
                sourceFile={sourceFile}
                setSourceFile={setSourceFile}
                settings={settings}
                onSaveRecipe={saveRecipe}
                loadSampleSignal={loadSampleSignal}
                pendingRecipe={pendingRecipe}
                onConsumedPendingRecipe={() => setPendingRecipe(null)}
                openExportSignal={openExportSignal}
                openRecipeSignal={openRecipeSignal}
              />
            }
          />
          <Route
            path="/recipes"
            element={
              <RecipesPage
                recipes={recipes}
                onRunRecipe={(steps) => {
                  if (!table) {
                    setLoadSampleSignal((n) => n + 1);
                  }
                  setPendingRecipe(steps);
                  navigate("/app");
                }}
                onImportRecipe={saveRecipe}
                onDeleteRecipe={removeRecipe}
              />
            }
          />
          <Route path="/api-docs" element={<ApiDocsPage />} />
          <Route
            path="/settings"
            element={
              <SettingsPage
                settings={settings}
                onChange={setSettings}
                onClearSession={() => {
                  setTable(null);
                  setOriginalRows(null);
                  setProblems([]);
                  setHistory([]);
                  setRedoStack([]);
                  setSourceFile(null);
                }}
              />
            }
          />
          <Route path="/about" element={<AboutPage />} />
        </Routes>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} actions={actions} />
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
