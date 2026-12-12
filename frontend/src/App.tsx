import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { ThemeProvider, useTheme } from "./components/theme";
import { TooltipProvider } from "./components/ui/tooltip";
import { AppShell } from "./components/layout/AppShell";
import { Skeleton } from "./components/ui/skeleton";

const Landing = lazy(() => import("./pages/Landing"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Studio = lazy(() => import("./pages/Studio"));
const Models = lazy(() => import("./pages/Models"));
const Dataset = lazy(() => import("./pages/Dataset"));
const HistoryPage = lazy(() => import("./pages/History"));
const Architecture = lazy(() => import("./pages/Architecture"));
const About = lazy(() => import("./pages/About"));
const NotFound = lazy(() => import("./pages/NotFound"));

function PageFallback() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading page">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-4 w-96 max-w-full" />
      <div className="grid gap-4 pt-4 sm:grid-cols-3"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
    </div>
  );
}

function ThemedToaster() {
  const { theme } = useTheme();
  return <Toaster theme={theme} position="bottom-right" toastOptions={{ classNames: { toast: "!bg-surface !border-line !text-text", description: "!text-text-2" } }} />;
}

export default function App() {
  return (
    <ThemeProvider>
      <TooltipProvider>
        <BrowserRouter>
          <Suspense fallback={<div className="p-10"><PageFallback /></div>}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/app" element={<AppShell />}>
                <Route index element={<Suspense fallback={<PageFallback />}><Dashboard /></Suspense>} />
                <Route path="predict" element={<Suspense fallback={<PageFallback />}><Studio /></Suspense>} />
                <Route path="history" element={<Suspense fallback={<PageFallback />}><HistoryPage /></Suspense>} />
                <Route path="models" element={<Suspense fallback={<PageFallback />}><Models /></Suspense>} />
                <Route path="dataset" element={<Suspense fallback={<PageFallback />}><Dataset /></Suspense>} />
                <Route path="architecture" element={<Suspense fallback={<PageFallback />}><Architecture /></Suspense>} />
                <Route path="about" element={<Suspense fallback={<PageFallback />}><About /></Suspense>} />
                <Route path="*" element={<NotFound />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
        <ThemedToaster />
      </TooltipProvider>
    </ThemeProvider>
  );
}
