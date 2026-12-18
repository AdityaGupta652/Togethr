import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CallOverlay } from '@/components/calls/CallOverlay';
import { AppShell } from '@/components/navigation/AppShell';
import { AuthProvider } from '@/context/AuthContext';
import { CallProvider } from '@/context/CallContext';

const HomePage = lazy(() => import('@/pages/Home/HomePage').then((m) => ({ default: m.HomePage })));
const ExplorePage = lazy(() =>
  import('@/pages/Explore/ExplorePage').then((m) => ({ default: m.ExplorePage })),
);
const MoviesPage = lazy(() =>
  import('@/pages/Movies/MoviesPage').then((m) => ({ default: m.MoviesPage })),
);
const VideosPage = lazy(() =>
  import('@/pages/Videos/VideosPage').then((m) => ({ default: m.VideosPage })),
);
const ImagesPage = lazy(() =>
  import('@/pages/Images/ImagesPage').then((m) => ({ default: m.ImagesPage })),
);
const WatchPage = lazy(() =>
  import('@/pages/Watch/WatchPage').then((m) => ({ default: m.WatchPage })),
);
const ChatsPage = lazy(() =>
  import('@/pages/Messages/ChatsPage').then((m) => ({ default: m.ChatsPage })),
);
const CallsPage = lazy(() =>
  import('@/pages/Calls/CallsPage').then((m) => ({ default: m.CallsPage })),
);
const ProfilePage = lazy(() =>
  import('@/pages/Profile/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const AuthPage = lazy(() =>
  import('@/pages/Authentication/AuthPage').then((m) => ({ default: m.AuthPage })),
);

const RouteFallback: React.FC = () => (
  <div className="flex min-h-[40vh] items-center justify-center text-sm text-[#A1A1AA]">
    Loading TOGETHR...
  </div>
);

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <CallProvider>
        <BrowserRouter>
          <CallOverlay />
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/auth" element={<AuthPage />} />
              <Route
                path="/*"
                element={
                  <AppShell>
                    <Routes>
                      <Route path="/" element={<HomePage />} />
                      <Route path="/explore" element={<ExplorePage />} />
                      <Route path="/movies" element={<MoviesPage />} />
                      <Route path="/videos" element={<VideosPage />} />
                      <Route path="/images" element={<ImagesPage />} />
                      <Route path="/watch" element={<WatchPage />} />
                      <Route path="/chats" element={<ChatsPage />} />
                      <Route path="/calls" element={<CallsPage />} />
                      <Route path="/profile" element={<ProfilePage />} />
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                  </AppShell>
                }
              />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </CallProvider>
    </AuthProvider>
  );
};

export default App;
