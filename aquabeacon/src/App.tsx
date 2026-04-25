import { AlertBanner } from './components/ui/AlertBanner';
import { TopNav } from './components/layout/TopNav';
import { StatusBar } from './components/layout/StatusBar';
import { LeftSidebar } from './components/layout/LeftSidebar';
import { RightPanel } from './components/layout/RightPanel';
import { MapPanel } from './components/map/MapPanel';
import { useLiveUpdates } from './hooks/useLiveUpdates';

export default function App() {
  // Start the WebSocket and API polling
  useLiveUpdates();

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden" style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}>
      <AlertBanner />
      <TopNav />
      
      <main className="flex-1 relative flex">
        <LeftSidebar />
        <MapPanel />
        <RightPanel />
      </main>
      
      <StatusBar />
    </div>
  );
}
