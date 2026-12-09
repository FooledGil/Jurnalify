import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  hasCompletedOnboarding,
  markOnboardingCompleted,
  OnboardingGuide
} from '../onboarding/OnboardingGuide';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

export interface AppLayoutOutletContext {
  openGuide: () => void;
}

export function AppLayout() {
  const { user } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  // Show interactive guide automatically on user's first login
  useEffect(() => {
    if (user?.id && !hasCompletedOnboarding(user.id)) {
      setGuideOpen(true);
    }
  }, [user?.id]);

  const handleCloseGuide = () => {
    if (user?.id) {
      markOnboardingCompleted(user.id);
    }
    setGuideOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-[#FAFAFA] text-zinc-900">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          onOpenMobileMenu={() => setMobileOpen(true)}
          onOpenGuide={() => setGuideOpen(true)}
        />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-10">
          <Outlet context={{ openGuide: () => setGuideOpen(true) } satisfies AppLayoutOutletContext} />
        </main>
      </div>

      <OnboardingGuide
        open={guideOpen}
        userName={user?.name}
        onClose={handleCloseGuide}
      />
    </div>
  );
}
