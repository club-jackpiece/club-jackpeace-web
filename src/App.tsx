import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { ArchivePage } from './pages/ArchivePage';
import { MarketPage } from './pages/MarketPage';
import { MarketDetailPage } from './pages/MarketDetailPage';
import { CommunityPage } from './pages/CommunityPage';
import { PostDetailPage } from './pages/PostDetailPage';
import { StudiosPage } from './pages/StudiosPage';
import { StudioDetailPage } from './pages/StudioDetailPage';
import { MembersPage } from './pages/MembersPage';
import { MemberProfilePage } from './pages/MemberProfilePage';
import { MessagesPage } from './pages/MessagesPage';
import { DmThreadPage } from './pages/DmThreadPage';
import { AuthPage } from './pages/AuthPage';
import { MePage } from './pages/MePage';
import { NotFoundPage } from './pages/NotFoundPage';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="archive" element={<ArchivePage />} />
            <Route path="market" element={<MarketPage />} />
            <Route path="market/:id" element={<MarketDetailPage />} />
            <Route path="community" element={<CommunityPage />} />
            <Route path="community/:id" element={<PostDetailPage />} />
            <Route path="studios" element={<StudiosPage />} />
            <Route path="studios/:id" element={<StudioDetailPage />} />
            <Route path="members" element={<MembersPage />} />
            <Route path="u/:handle" element={<MemberProfilePage />} />
            <Route path="messages" element={<MessagesPage />} />
            <Route path="messages/:handle" element={<DmThreadPage />} />
            <Route path="login" element={<AuthPage />} />
            <Route path="me" element={<MePage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
