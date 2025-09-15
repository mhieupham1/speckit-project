import { ComponentChildren } from 'preact';
import { useCallback, useState, useEffect } from 'preact/hooks';

interface MobileLayoutProps {
  children: ComponentChildren;
  className?: string;
}

interface ViewportInfo {
  width: number;
  height: number;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isLandscape: boolean;
  isPortrait: boolean;
}

const BREAKPOINTS = {
  mobile: 768,
  tablet: 1024,
};

export function MobileLayout({ children, className = '' }: MobileLayoutProps) {
  const [viewport, setViewport] = useState<ViewportInfo>(() => {
    if (typeof window === 'undefined') {
      return {
        width: 1024,
        height: 768,
        isMobile: false,
        isTablet: true,
        isDesktop: false,
        isLandscape: true,
        isPortrait: false,
      };
    }

    const width = window.innerWidth;
    const height = window.innerHeight;

    return {
      width,
      height,
      isMobile: width < BREAKPOINTS.mobile,
      isTablet: width >= BREAKPOINTS.mobile && width < BREAKPOINTS.tablet,
      isDesktop: width >= BREAKPOINTS.tablet,
      isLandscape: width > height,
      isPortrait: height > width,
    };
  });

  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activePanel, setActivePanel] = useState<'piano' | 'controls' | 'lessons' | 'settings'>('piano');

  // Update viewport info on resize
  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;

      setViewport({
        width,
        height,
        isMobile: width < BREAKPOINTS.mobile,
        isTablet: width >= BREAKPOINTS.mobile && width < BREAKPOINTS.tablet,
        isDesktop: width >= BREAKPOINTS.tablet,
        isLandscape: width > height,
        isPortrait: height > width,
      });
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Detect virtual keyboard on mobile
  useEffect(() => {
    if (!viewport.isMobile) return;

    const handleVisualViewportChange = () => {
      if (window.visualViewport) {
        const heightDifference = window.innerHeight - window.visualViewport.height;
        setIsKeyboardVisible(heightDifference > 150); // Threshold for keyboard detection
      }
    };

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', handleVisualViewportChange);
      return () => window.visualViewport?.removeEventListener('resize', handleVisualViewportChange);
    }
  }, [viewport.isMobile]);

  // Close sidebar when clicking outside on mobile
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (sidebarOpen && !target.closest('[data-sidebar]') && !target.closest('[data-sidebar-toggle]')) {
        setSidebarOpen(false);
      }
    };

    if (viewport.isMobile && sidebarOpen) {
      document.addEventListener('click', handleOutsideClick);
      return () => document.removeEventListener('click', handleOutsideClick);
    }
  }, [viewport.isMobile, sidebarOpen]);

  const handlePanelSwitch = useCallback((panel: typeof activePanel) => {
    setActivePanel(panel);
    if (viewport.isMobile) {
      setSidebarOpen(false);
    }
  }, [viewport.isMobile]);

  const renderMobileNavigation = () => (
    <div className="fixed bottom-0 left-0 right-0 bg-gray-900/95 backdrop-blur-md border-t border-white/20 z-40">
      <div className="flex justify-around py-2">
        {[
          { key: 'piano', icon: '🎹', label: 'Piano' },
          { key: 'controls', icon: '🎛️', label: 'Controls' },
          { key: 'lessons', icon: '📚', label: 'Lessons' },
          { key: 'settings', icon: '⚙️', label: 'Settings' },
        ].map(({ key, icon, label }) => (
          <button
            key={key}
            onClick={() => handlePanelSwitch(key as typeof activePanel)}
            className={`
              flex flex-col items-center justify-center py-2 px-4 rounded-lg transition-all min-w-[60px]
              ${activePanel === key
                ? 'bg-blue-500/30 text-blue-200'
                : 'text-white/70 hover:text-white hover:bg-white/10'
              }
            `}
            aria-label={`Switch to ${label}`}
          >
            <span className="text-lg mb-1">{icon}</span>
            <span className="text-xs font-medium">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );

  const renderDesktopSidebar = () => (
    <div className="fixed left-0 top-0 bottom-0 w-16 bg-gray-900/95 backdrop-blur-md border-r border-white/20 z-40">
      <div className="flex flex-col items-center py-6 space-y-6">
        {[
          { key: 'piano', icon: '🎹', label: 'Piano' },
          { key: 'controls', icon: '🎛️', label: 'Controls' },
          { key: 'lessons', icon: '📚', label: 'Lessons' },
          { key: 'settings', icon: '⚙️', label: 'Settings' },
        ].map(({ key, icon, label }) => (
          <button
            key={key}
            onClick={() => handlePanelSwitch(key as typeof activePanel)}
            className={`
              flex flex-col items-center justify-center p-3 rounded-lg transition-all w-12 h-12
              ${activePanel === key
                ? 'bg-blue-500/30 text-blue-200'
                : 'text-white/70 hover:text-white hover:bg-white/10'
              }
            `}
            aria-label={`Switch to ${label}`}
            title={label}
          >
            <span className="text-xl">{icon}</span>
          </button>
        ))}
      </div>
    </div>
  );

  const renderMobileSidebar = () => (
    <>
      {/* Backdrop */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-30" />
      )}

      {/* Sidebar */}
      <div
        className={`
          fixed top-0 left-0 bottom-0 w-72 bg-gray-900/95 backdrop-blur-md border-r border-white/20 z-40
          transform transition-transform duration-300 ease-in-out
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
        data-sidebar
      >
        <div className="p-6">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-xl font-semibold text-white">Piano Learning</h2>
            <button
              onClick={() => setSidebarOpen(false)}
              className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              aria-label="Close sidebar"
            >
              ✕
            </button>
          </div>

          <nav className="space-y-2">
            {[
              { key: 'piano', icon: '🎹', label: 'Piano Keyboard' },
              { key: 'controls', icon: '🎛️', label: 'Audio Controls' },
              { key: 'lessons', icon: '📚', label: 'Lessons' },
              { key: 'settings', icon: '⚙️', label: 'Settings' },
            ].map(({ key, icon, label }) => (
              <button
                key={key}
                onClick={() => handlePanelSwitch(key as typeof activePanel)}
                className={`
                  w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-all text-left
                  ${activePanel === key
                    ? 'bg-blue-500/30 text-blue-200'
                    : 'text-white/70 hover:text-white hover:bg-white/10'
                  }
                `}
              >
                <span className="text-xl">{icon}</span>
                <span className="font-medium">{label}</span>
              </button>
            ))}
          </nav>
        </div>
      </div>
    </>
  );

  const renderHeader = () => (
    <header className="sticky top-0 bg-gray-900/95 backdrop-blur-md border-b border-white/20 z-30">
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center space-x-3">
          {viewport.isMobile && (
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              aria-label="Open menu"
              data-sidebar-toggle
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          )}
          <h1 className="text-lg font-semibold text-white">
            {viewport.isMobile ? '🎹' : 'Piano Learning Tool'}
          </h1>
        </div>

        {/* Status indicators */}
        <div className="flex items-center space-x-2">
          {viewport.isMobile && isKeyboardVisible && (
            <div className="px-2 py-1 bg-orange-500/20 text-orange-200 rounded text-xs">
              Keyboard
            </div>
          )}
          <div className="px-2 py-1 bg-green-500/20 text-green-200 rounded text-xs">
            Online
          </div>
        </div>
      </div>
    </header>
  );

  const getContentClasses = () => {
    let classes = 'flex-1 overflow-hidden';

    if (viewport.isDesktop) {
      classes += ' ml-16'; // Account for desktop sidebar
    }

    if (viewport.isMobile) {
      classes += ' pb-20'; // Account for mobile navigation
      if (isKeyboardVisible) {
        classes += ' pb-4'; // Reduce padding when keyboard is visible
      }
    }

    return classes;
  };

  const getPanelClasses = () => {
    let classes = 'h-full overflow-y-auto';

    if (viewport.isMobile) {
      classes += ` ${activePanel === 'piano' ? 'block' : 'hidden'}`;
    }

    return classes;
  };

  return (
    <div className={`min-h-screen bg-gradient-to-br from-purple-400 via-pink-500 to-red-500 flex flex-col ${className}`}>
      {renderHeader()}

      {/* Desktop Sidebar */}
      {viewport.isDesktop && renderDesktopSidebar()}

      {/* Mobile Sidebar */}
      {viewport.isMobile && renderMobileSidebar()}

      {/* Main Content */}
      <main className={getContentClasses()}>
        <div className="h-full p-4">
          {/* Content panels for mobile - only show active panel */}
          {viewport.isMobile ? (
            <div className="h-full">
              {activePanel === 'piano' && (
                <div className="h-full">
                  {children}
                </div>
              )}
              {activePanel === 'controls' && (
                <div className="space-y-4">
                  <h2 className="text-xl font-semibold text-white mb-4">Audio Controls</h2>
                  {/* Audio controls would be rendered here */}
                </div>
              )}
              {activePanel === 'lessons' && (
                <div className="space-y-4">
                  <h2 className="text-xl font-semibold text-white mb-4">Lessons</h2>
                  {/* Lesson interface would be rendered here */}
                </div>
              )}
              {activePanel === 'settings' && (
                <div className="space-y-4">
                  <h2 className="text-xl font-semibold text-white mb-4">Settings</h2>
                  {/* Settings panel would be rendered here */}
                </div>
              )}
            </div>
          ) : (
            // Desktop layout - show all content
            <div className="h-full">
              {children}
            </div>
          )}
        </div>
      </main>

      {/* Mobile Navigation */}
      {viewport.isMobile && renderMobileNavigation()}

      {/* Viewport info for debugging (only in development) */}
      {process.env.NODE_ENV === 'development' && (
        <div className="fixed top-16 right-4 bg-black/80 text-white p-2 rounded text-xs font-mono z-50">
          <div>W: {viewport.width}px</div>
          <div>H: {viewport.height}px</div>
          <div>{viewport.isMobile ? 'Mobile' : viewport.isTablet ? 'Tablet' : 'Desktop'}</div>
          <div>{viewport.isLandscape ? 'Landscape' : 'Portrait'}</div>
          {isKeyboardVisible && <div className="text-orange-300">Keyboard</div>}
        </div>
      )}
    </div>
  );
}

// Hook to provide viewport information to child components
export function useViewport(): ViewportInfo {
  const [viewport, setViewport] = useState<ViewportInfo>(() => {
    if (typeof window === 'undefined') {
      return {
        width: 1024,
        height: 768,
        isMobile: false,
        isTablet: true,
        isDesktop: false,
        isLandscape: true,
        isPortrait: false,
      };
    }

    const width = window.innerWidth;
    const height = window.innerHeight;

    return {
      width,
      height,
      isMobile: width < BREAKPOINTS.mobile,
      isTablet: width >= BREAKPOINTS.mobile && width < BREAKPOINTS.tablet,
      isDesktop: width >= BREAKPOINTS.tablet,
      isLandscape: width > height,
      isPortrait: height > width,
    };
  });

  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;

      setViewport({
        width,
        height,
        isMobile: width < BREAKPOINTS.mobile,
        isTablet: width >= BREAKPOINTS.mobile && width < BREAKPOINTS.tablet,
        isDesktop: width >= BREAKPOINTS.tablet,
        isLandscape: width > height,
        isPortrait: height > width,
      });
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return viewport;
}