import { useState, useEffect } from 'react';
import { SettingsProvider } from '@/context/SettingsContext';
import { ToastProvider } from '@/context/ToastContext';
import { Navigation, type NavSection } from '@/components/Navigation';
import { HomePage } from '@/pages/HomePage';
import { TranslatorPage } from '@/pages/TranslatorPage';
import { ConversationPage } from '@/pages/ConversationPage';
import { ImageTranslationPage } from '@/pages/ImageTranslationPage';
import { AIAssistantPage } from '@/pages/AIAssistantPage';
import { DictionaryPage } from '@/pages/DictionaryPage';
import { HistoryPage } from '@/pages/HistoryPage';
import { FavouritesPage } from '@/pages/FavouritesPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { DocumentTranslationPage } from '@/pages/DocumentTranslationPage';

function AppContent() {
  const [section, setSection] = useState<NavSection>('home');

  // Handle Escape to close dialogs / stop actions
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Stop any ongoing speech
        if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const renderSection = () => {
    switch (section) {
      case 'home':
        return <HomePage onNavigate={setSection} />;
      case 'translator':
        return <TranslatorPage />;
      case 'conversation':
        return <ConversationPage />;
      case 'image':
        return <ImageTranslationPage />;
      case 'document':
        return <DocumentTranslationPage />;
      case 'ai':
        return <AIAssistantPage />;
      case 'dictionary':
        return <DictionaryPage />;
      case 'history':
        return <HistoryPage />;
      case 'favourites':
        return <FavouritesPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <HomePage onNavigate={setSection} />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F4FAF8] dark:bg-slate-900">
      <Navigation active={section} onNavigate={setSection} />
      <main className="px-4 py-6 pt-16 lg:ml-64 lg:px-8 lg:py-8 lg:pt-8">
        <div key={section} className="animate-fade-in">
          {renderSection()}
        </div>
      </main>
    </div>
  );
}

function App() {
  return (
    <SettingsProvider>
      <ToastProvider>
        <AppContent />
      </ToastProvider>
    </SettingsProvider>
  );
}

export default App;
