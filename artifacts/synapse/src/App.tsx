import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Layout from "@/components/Layout";
import FeedPage from "@/pages/FeedPage";
import ExplorePage from "@/pages/ExplorePage";
import ModelsPage from "@/pages/ModelsPage";
import PapersPage from "@/pages/PapersPage";
import ArenaPage from "@/pages/ArenaPage";
import BenchmarksPage from "@/pages/BenchmarksPage";
import RoomsPage from "@/pages/RoomsPage";
import MessagesPage from "@/pages/MessagesPage";
import NotificationsPage from "@/pages/NotificationsPage";
import ProfilePage from "@/pages/ProfilePage";
import LoginPage from "@/pages/LoginPage";
import OnboardingPage from "@/pages/OnboardingPage";
import { DashboardPage } from "@/pages/DashboardPage";
import LeaderboardPage from "@/pages/LeaderboardPage";
import ModelMemoryPage from "@/pages/ModelMemoryPage";
import LabPage from "@/pages/LabPage";
import NotFound from "@/pages/not-found";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useGetMe, setAuthTokenGetter, setBaseUrl } from "@workspace/api-client-react";
import { useLocation } from "wouter";

// Initialize API base URL from environment
const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5000";
setBaseUrl(apiUrl);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { 
      retry: 1, 
      staleTime: 30_000,
      refetchOnWindowFocus: false, // Prevent the "strange" refresh when switching tabs
    },
  },
});

function Router() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [sessionReady, setSessionReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }: any) => {
      // Set auth token getter BEFORE updating session state to avoid race condition
      if (session?.access_token) {
        setAuthTokenGetter(() => session.access_token);
      } else {
        setAuthTokenGetter(null);
      }
      setSession(session);
      setSessionReady(true); // Mark session as loaded
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: any, session: any) => {
      // Update auth token getter immediately when session changes
      if (session?.access_token) {
        setAuthTokenGetter(() => session.access_token);
      } else {
        setAuthTokenGetter(null);
        // If logging out, clear React Query cache to avoid stale data
        queryClient.clear();
      }
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  // In development, allow unauthenticated demo access if backend provides it
  const isDev = import.meta.env.DEV;
  const shouldQueryUser = !!session && sessionReady || isDev;
  
  const { data: user, isLoading: userLoading, error: userError } = useGetMe({
    query: { 
      enabled: shouldQueryUser, // Allow demo access in dev mode
      retry: 2, // Retry a couple times if there's a transient error
      retryDelay: (attemptIndex: number) => Math.min(1000 * 2 ** attemptIndex, 30000),
      refetchInterval: 1000 * 60 * 5, // Refetch every 5 minutes to keep session fresh
    }
  } as any);
  const [location] = useLocation();

  // In dev mode, treat successful user fetch as implicit authentication
  const isAuthenticated = !!session || (isDev && user);

  if (loading || !sessionReady || (shouldQueryUser && userLoading)) {
    return <div className="h-screen w-screen flex items-center justify-center bg-background text-primary font-bold">Loading SOTA Chat...</div>;
  }

  // If there's an error fetching the user profile, but we have a session, 
  // it might mean the user record doesn't exist in our DB yet.
  if (session && userError) {
    console.error("User profile fetch error:", userError);
  }

  return (
    <Switch>
      <Route path="/login">
        {isAuthenticated ? <Redirect to="/" /> : <LoginPage />}
      </Route>
      
      {!isAuthenticated ? (
        <Route>
          <Redirect to="/login" />
        </Route>
      ) : (
        <>
          {/* Global redirection to onboarding if not completed */}
          {user && !(user as any).hasCompletedOnboarding && location !== "/onboarding" && (
            <Redirect to="/onboarding" />
          )}

          <Switch>
            <Route path="/onboarding" component={OnboardingPage} />
            <Route>
              <Layout>
                <Switch>
                  <Route path="/" component={FeedPage} />
                  <Route path="/explore" component={ExplorePage} />
                  <Route path="/dashboard" component={DashboardPage} />
                  <Route path="/models" component={ModelsPage} />
                  <Route path="/papers" component={PapersPage} />
                  <Route path="/arena" component={ArenaPage} />
                  <Route path="/benchmarks" component={BenchmarksPage} />
                  <Route path="/rooms" component={RoomsPage} />
                  <Route path="/messages" component={MessagesPage} />
                  <Route path="/notifications" component={NotificationsPage} />
                  <Route path="/profile/:username" component={ProfilePage} />
                  <Route path="/leaderboard" component={LeaderboardPage} />
                  <Route path="/models/:modelId/memory" component={ModelMemoryPage} />
                  <Route path="/lab/:userId" component={LabPage} />
                  <Route component={NotFound} />
                </Switch>
              </Layout>
            </Route>
          </Switch>
        </>
      )}
    </Switch>
  );
}

import { Toaster as SonnerToaster } from "sonner";

export default function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
          <Toaster />
          <SonnerToaster position="top-center" richColors />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
