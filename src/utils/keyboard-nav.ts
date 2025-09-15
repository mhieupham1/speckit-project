// Keyboard Navigation Support
// Date: 2025-09-14
// Phase: Phase 3.7

import { useEffect, useCallback, useRef } from 'preact/hooks';

// Keyboard navigation configuration
export interface KeyboardNavConfig {
  enabled: boolean;
  skipToMainContent: boolean;
  focusVisibleOnly: boolean;
  trapFocus: boolean;
  announceNavigation: boolean;
  customKeyMappings: Record<string, () => void>;
}

// Focusable element selectors
export const FOCUSABLE_SELECTORS = [
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'a[href]',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
  'audio[controls]',
  'video[controls]',
  'iframe',
  'object',
  'embed',
  'area[href]',
  'summary',
  '[role="button"]:not([disabled])',
  '[role="link"]',
  '[role="tab"]:not([disabled])',
  '[role="menuitem"]:not([disabled])',
  '[role="option"]:not([disabled])'
].join(', ');

// Keyboard event key codes
export const KEY_CODES = {
  TAB: 'Tab',
  ENTER: 'Enter',
  SPACE: ' ',
  ESCAPE: 'Escape',
  ARROW_UP: 'ArrowUp',
  ARROW_DOWN: 'ArrowDown',
  ARROW_LEFT: 'ArrowLeft',
  ARROW_RIGHT: 'ArrowRight',
  HOME: 'Home',
  END: 'End',
  PAGE_UP: 'PageUp',
  PAGE_DOWN: 'PageDown',
  F6: 'F6'
} as const;

// Navigation direction
export type NavigationDirection = 'next' | 'previous' | 'first' | 'last' | 'up' | 'down' | 'left' | 'right';

// Keyboard Navigation Manager
export class KeyboardNavigationManager {
  private config: KeyboardNavConfig;
  private currentFocusIndex: number = 0;
  private focusableElements: HTMLElement[] = [];
  private skipLinksContainer: HTMLElement | null = null;
  private lastFocusedElement: HTMLElement | null = null;
  private navigationHistory: HTMLElement[] = [];

  constructor(config: Partial<KeyboardNavConfig> = {}) {
    this.config = {
      enabled: true,
      skipToMainContent: true,
      focusVisibleOnly: true,
      trapFocus: false,
      announceNavigation: false,
      customKeyMappings: {},
      ...config
    };

    if (this.config.enabled) {
      this.initialize();
    }
  }

  private initialize(): void {
    if (typeof window === 'undefined') return;

    this.setupSkipLinks();
    this.setupGlobalKeyboardListeners();
    this.setupFocusManagement();
    this.updateFocusableElements();
  }

  private setupSkipLinks(): void {
    if (!this.config.skipToMainContent) return;

    // Create skip links container
    this.skipLinksContainer = document.createElement('div');
    this.skipLinksContainer.className = 'skip-links';
    this.skipLinksContainer.style.cssText = `
      position: fixed;
      top: -100px;
      left: 0;
      width: 100%;
      z-index: 9999;
      background: #000;
      color: #fff;
      padding: 0;
      margin: 0;
      list-style: none;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
    `;

    // Add skip links
    const skipLinks = [
      { text: 'Skip to main content', target: 'main' },
      { text: 'Skip to piano keyboard', target: '[role="application"]' },
      { text: 'Skip to navigation', target: 'nav' }
    ];

    skipLinks.forEach(({ text, target }) => {
      const link = document.createElement('a');
      link.href = '#';
      link.textContent = text;
      link.style.cssText = `
        display: block;
        padding: 8px 16px;
        color: #fff;
        text-decoration: none;
        font-size: 14px;
        border-bottom: 1px solid #333;
        transform: translateY(-100%);
        transition: transform 0.2s ease-in-out;
      `;

      link.addEventListener('click', (e) => {
        e.preventDefault();
        const targetElement = document.querySelector(target) as HTMLElement;
        if (targetElement) {
          this.focusElement(targetElement);
          this.announceNavigation(`Skipped to ${text.toLowerCase()}`);
        }
      });

      link.addEventListener('focus', () => {
        link.style.transform = 'translateY(0)';
      });

      link.addEventListener('blur', () => {
        link.style.transform = 'translateY(-100%)';
      });

      this.skipLinksContainer!.appendChild(link);
    });

    // Insert at the beginning of body
    document.body.insertBefore(this.skipLinksContainer, document.body.firstChild);
  }

  private setupGlobalKeyboardListeners(): void {
    document.addEventListener('keydown', this.handleGlobalKeyDown.bind(this));
    document.addEventListener('focusin', this.handleFocusIn.bind(this));
    document.addEventListener('focusout', this.handleFocusOut.bind(this));
  }

  private setupFocusManagement(): void {
    // Add focus-visible polyfill behavior
    if (this.config.focusVisibleOnly) {
      document.addEventListener('mousedown', () => {
        document.body.classList.add('using-mouse');
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === KEY_CODES.TAB) {
          document.body.classList.remove('using-mouse');
        }
      });
    }
  }

  private handleGlobalKeyDown(event: KeyboardEvent): void {
    if (!this.config.enabled) return;

    // Handle custom key mappings first
    const customHandler = this.config.customKeyMappings[event.key];
    if (customHandler) {
      customHandler();
      return;
    }

    // Handle standard navigation keys
    switch (event.key) {
      case KEY_CODES.F6:
        event.preventDefault();
        this.navigateToNextLandmark(event.shiftKey ? 'previous' : 'next');
        break;

      case KEY_CODES.ESCAPE:
        this.handleEscape();
        break;

      case KEY_CODES.TAB:
        if (this.config.trapFocus) {
          this.handleTrapFocus(event);
        }
        break;

      case KEY_CODES.ENTER:
      case KEY_CODES.SPACE:
        this.handleActivation(event);
        break;

      case KEY_CODES.ARROW_UP:
      case KEY_CODES.ARROW_DOWN:
      case KEY_CODES.ARROW_LEFT:
      case KEY_CODES.ARROW_RIGHT:
        this.handleArrowNavigation(event);
        break;

      case KEY_CODES.HOME:
      case KEY_CODES.END:
        this.handleHomeEnd(event);
        break;
    }
  }

  private handleFocusIn(event: FocusEvent): void {
    const target = event.target as HTMLElement;
    if (target) {
      this.lastFocusedElement = target;
      this.addToNavigationHistory(target);
      this.currentFocusIndex = this.focusableElements.indexOf(target);
    }
  }

  private handleFocusOut(event: FocusEvent): void {
    // Handle focus management
  }

  private navigateToNextLandmark(direction: 'next' | 'previous'): void {
    const landmarks = document.querySelectorAll([
      'main',
      'nav',
      '[role="main"]',
      '[role="navigation"]',
      '[role="complementary"]',
      '[role="banner"]',
      '[role="contentinfo"]',
      '[role="search"]'
    ].join(', ')) as NodeListOf<HTMLElement>;

    if (landmarks.length === 0) return;

    const currentLandmark = document.activeElement?.closest('[role], main, nav') as HTMLElement;
    let currentIndex = Array.from(landmarks).indexOf(currentLandmark);

    if (currentIndex === -1) currentIndex = 0;

    const nextIndex = direction === 'next'
      ? (currentIndex + 1) % landmarks.length
      : (currentIndex - 1 + landmarks.length) % landmarks.length;

    const nextLandmark = landmarks[nextIndex];
    this.focusElement(nextLandmark);
    this.announceNavigation(`Navigated to ${this.getLandmarkLabel(nextLandmark)}`);
  }

  private handleEscape(): void {
    // Close modals, menus, or return to main content
    const activeModal = document.querySelector('[role="dialog"][aria-modal="true"]') as HTMLElement;
    if (activeModal) {
      const closeButton = activeModal.querySelector('[aria-label*="close"], [aria-label*="Close"]') as HTMLElement;
      if (closeButton) {
        closeButton.click();
        return;
      }
    }

    // Return focus to main content
    const mainContent = document.querySelector('main, [role="main"]') as HTMLElement;
    if (mainContent) {
      this.focusElement(mainContent);
    }
  }

  private handleTrapFocus(event: KeyboardEvent): void {
    const modal = document.querySelector('[role="dialog"][aria-modal="true"]') as HTMLElement;
    if (!modal) return;

    const focusableInModal = this.getFocusableElements(modal);
    if (focusableInModal.length === 0) return;

    const firstFocusable = focusableInModal[0];
    const lastFocusable = focusableInModal[focusableInModal.length - 1];

    if (event.shiftKey) {
      if (document.activeElement === firstFocusable) {
        event.preventDefault();
        this.focusElement(lastFocusable);
      }
    } else {
      if (document.activeElement === lastFocusable) {
        event.preventDefault();
        this.focusElement(firstFocusable);
      }
    }
  }

  private handleActivation(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (!target) return;

    const role = target.getAttribute('role');
    const tagName = target.tagName.toLowerCase();

    // Handle activation for custom interactive elements
    if (role === 'button' && tagName !== 'button') {
      event.preventDefault();
      target.click();
    }
  }

  private handleArrowNavigation(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (!target) return;

    const role = target.getAttribute('role');
    const parent = target.parentElement;

    // Handle arrow navigation in specific contexts
    if (role === 'tab' || parent?.getAttribute('role') === 'tablist') {
      this.handleTabNavigation(event);
    } else if (role === 'menuitem' || parent?.getAttribute('role') === 'menu') {
      this.handleMenuNavigation(event);
    } else if (target.closest('[role="application"]')) {
      // Piano keyboard navigation
      this.handlePianoNavigation(event);
    } else if (role === 'option' || parent?.getAttribute('role') === 'listbox') {
      this.handleListboxNavigation(event);
    }
  }

  private handleTabNavigation(event: KeyboardEvent): void {
    const tablist = event.target instanceof HTMLElement
      ? event.target.closest('[role="tablist"]')
      : null;
    if (!tablist) return;

    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]')) as HTMLElement[];
    const currentIndex = tabs.indexOf(event.target as HTMLElement);

    let nextIndex: number;
    if (event.key === KEY_CODES.ARROW_LEFT || event.key === KEY_CODES.ARROW_UP) {
      nextIndex = currentIndex > 0 ? currentIndex - 1 : tabs.length - 1;
    } else {
      nextIndex = currentIndex < tabs.length - 1 ? currentIndex + 1 : 0;
    }

    event.preventDefault();
    this.focusElement(tabs[nextIndex]);
    tabs[nextIndex].click(); // Activate the tab
  }

  private handleMenuNavigation(event: KeyboardEvent): void {
    const menu = event.target instanceof HTMLElement
      ? event.target.closest('[role="menu"]')
      : null;
    if (!menu) return;

    const menuItems = Array.from(menu.querySelectorAll('[role="menuitem"]')) as HTMLElement[];
    const currentIndex = menuItems.indexOf(event.target as HTMLElement);

    let nextIndex: number;
    if (event.key === KEY_CODES.ARROW_UP) {
      nextIndex = currentIndex > 0 ? currentIndex - 1 : menuItems.length - 1;
    } else if (event.key === KEY_CODES.ARROW_DOWN) {
      nextIndex = currentIndex < menuItems.length - 1 ? currentIndex + 1 : 0;
    } else {
      return;
    }

    event.preventDefault();
    this.focusElement(menuItems[nextIndex]);
  }

  private handlePianoNavigation(event: KeyboardEvent): void {
    const pianoKeyboard = document.querySelector('[role="application"]') as HTMLElement;
    if (!pianoKeyboard) return;

    const pianoKeys = Array.from(pianoKeyboard.querySelectorAll('[role="button"]')) as HTMLElement[];
    const currentIndex = pianoKeys.indexOf(event.target as HTMLElement);

    if (currentIndex === -1) return;

    let nextIndex: number;
    if (event.key === KEY_CODES.ARROW_LEFT) {
      nextIndex = Math.max(0, currentIndex - 1);
    } else if (event.key === KEY_CODES.ARROW_RIGHT) {
      nextIndex = Math.min(pianoKeys.length - 1, currentIndex + 1);
    } else {
      return;
    }

    event.preventDefault();
    this.focusElement(pianoKeys[nextIndex]);
  }

  private handleListboxNavigation(event: KeyboardEvent): void {
    const listbox = event.target instanceof HTMLElement
      ? event.target.closest('[role="listbox"]')
      : null;
    if (!listbox) return;

    const options = Array.from(listbox.querySelectorAll('[role="option"]')) as HTMLElement[];
    const currentIndex = options.indexOf(event.target as HTMLElement);

    let nextIndex: number;
    if (event.key === KEY_CODES.ARROW_UP) {
      nextIndex = currentIndex > 0 ? currentIndex - 1 : options.length - 1;
    } else if (event.key === KEY_CODES.ARROW_DOWN) {
      nextIndex = currentIndex < options.length - 1 ? currentIndex + 1 : 0;
    } else {
      return;
    }

    event.preventDefault();
    this.focusElement(options[nextIndex]);
  }

  private handleHomeEnd(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (!target) return;

    const container = target.closest('[role="tablist"], [role="menu"], [role="listbox"], [role="application"]');
    if (!container) return;

    const focusableInContainer = this.getFocusableElements(container as HTMLElement);
    if (focusableInContainer.length === 0) return;

    event.preventDefault();
    if (event.key === KEY_CODES.HOME) {
      this.focusElement(focusableInContainer[0]);
    } else {
      this.focusElement(focusableInContainer[focusableInContainer.length - 1]);
    }
  }

  public focusElement(element: HTMLElement): void {
    if (!element || !element.focus) return;

    element.focus();

    // Scroll into view if needed
    element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  public updateFocusableElements(): void {
    this.focusableElements = this.getFocusableElements(document.body);
  }

  private getFocusableElements(container: HTMLElement = document.body): HTMLElement[] {
    const elements = Array.from(container.querySelectorAll(FOCUSABLE_SELECTORS)) as HTMLElement[];
    return elements.filter(el => {
      // Filter out hidden elements
      const style = window.getComputedStyle(el);
      return style.display !== 'none' &&
             style.visibility !== 'hidden' &&
             !el.hasAttribute('inert') &&
             !el.matches('[aria-hidden="true"]');
    });
  }

  private addToNavigationHistory(element: HTMLElement): void {
    // Remove if already exists
    this.navigationHistory = this.navigationHistory.filter(el => el !== element);

    // Add to front
    this.navigationHistory.unshift(element);

    // Keep only last 10 items
    if (this.navigationHistory.length > 10) {
      this.navigationHistory = this.navigationHistory.slice(0, 10);
    }
  }

  private getLandmarkLabel(landmark: HTMLElement): string {
    const ariaLabel = landmark.getAttribute('aria-label');
    if (ariaLabel) return ariaLabel;

    const role = landmark.getAttribute('role');
    if (role) return role;

    const tagName = landmark.tagName.toLowerCase();
    return tagName === 'main' ? 'main content' : tagName;
  }

  private announceNavigation(message: string): void {
    if (!this.config.announceNavigation) return;

    const announcement = document.createElement('div');
    announcement.setAttribute('aria-live', 'polite');
    announcement.setAttribute('aria-atomic', 'true');
    announcement.style.cssText = `
      position: absolute;
      left: -10000px;
      width: 1px;
      height: 1px;
      overflow: hidden;
    `;

    document.body.appendChild(announcement);
    announcement.textContent = message;

    setTimeout(() => {
      document.body.removeChild(announcement);
    }, 1000);
  }

  // Public API methods
  public enable(): void {
    this.config.enabled = true;
    this.updateFocusableElements();
  }

  public disable(): void {
    this.config.enabled = false;
  }

  public setTrapFocus(enabled: boolean): void {
    this.config.trapFocus = enabled;
  }

  public goToNextFocusable(): void {
    const nextIndex = (this.currentFocusIndex + 1) % this.focusableElements.length;
    this.focusElement(this.focusableElements[nextIndex]);
  }

  public goToPreviousFocusable(): void {
    const prevIndex = (this.currentFocusIndex - 1 + this.focusableElements.length) % this.focusableElements.length;
    this.focusElement(this.focusableElements[prevIndex]);
  }

  public returnToPreviousFocus(): void {
    if (this.navigationHistory.length > 1) {
      // Get the second item (first is current focus)
      const previousElement = this.navigationHistory[1];
      if (previousElement && document.contains(previousElement)) {
        this.focusElement(previousElement);
      }
    }
  }

  public destroy(): void {
    this.config.enabled = false;

    // Remove event listeners
    document.removeEventListener('keydown', this.handleGlobalKeyDown);
    document.removeEventListener('focusin', this.handleFocusIn);
    document.removeEventListener('focusout', this.handleFocusOut);

    // Remove skip links
    if (this.skipLinksContainer && this.skipLinksContainer.parentNode) {
      this.skipLinksContainer.parentNode.removeChild(this.skipLinksContainer);
    }
  }
}

// Singleton instance
let keyboardNavigationManager: KeyboardNavigationManager | null = null;

// Get or create keyboard navigation manager
export function getKeyboardNavigationManager(config?: Partial<KeyboardNavConfig>): KeyboardNavigationManager {
  if (!keyboardNavigationManager) {
    keyboardNavigationManager = new KeyboardNavigationManager(config);
  }
  return keyboardNavigationManager;
}

// React hook for keyboard navigation
export function useKeyboardNavigation(config?: Partial<KeyboardNavConfig>) {
  const managerRef = useRef<KeyboardNavigationManager | null>(null);

  useEffect(() => {
    managerRef.current = getKeyboardNavigationManager(config);

    return () => {
      if (managerRef.current) {
        // Don't destroy singleton, just disable for this component
      }
    };
  }, []);

  return {
    manager: managerRef.current,
    focusElement: (element: HTMLElement) => managerRef.current?.focusElement(element),
    updateFocusableElements: () => managerRef.current?.updateFocusableElements(),
    enable: () => managerRef.current?.enable(),
    disable: () => managerRef.current?.disable(),
    setTrapFocus: (enabled: boolean) => managerRef.current?.setTrapFocus(enabled),
    goToNextFocusable: () => managerRef.current?.goToNextFocusable(),
    goToPreviousFocusable: () => managerRef.current?.goToPreviousFocusable(),
    returnToPreviousFocus: () => managerRef.current?.returnToPreviousFocus()
  };
}

// Hook for modal focus management
export function useModalFocus(isOpen: boolean, modalRef: React.RefObject<HTMLElement>) {
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const keyboardNav = useKeyboardNavigation();

  useEffect(() => {
    if (!isOpen || !modalRef.current || !keyboardNav.manager) return;

    // Store previous focus
    previousFocusRef.current = document.activeElement as HTMLElement;

    // Set focus trap
    keyboardNav.setTrapFocus(true);

    // Focus first focusable element in modal
    const firstFocusable = modalRef.current.querySelector(FOCUSABLE_SELECTORS) as HTMLElement;
    if (firstFocusable) {
      setTimeout(() => keyboardNav.focusElement(firstFocusable), 0);
    }

    return () => {
      // Remove focus trap
      keyboardNav.setTrapFocus(false);

      // Return focus to previous element
      if (previousFocusRef.current && document.contains(previousFocusRef.current)) {
        keyboardNav.focusElement(previousFocusRef.current);
      }
    };
  }, [isOpen, modalRef, keyboardNav]);
}

// Utility function to make any element focusable
export function makeFocusable(element: HTMLElement, options: {
  tabIndex?: number;
  role?: string;
  ariaLabel?: string;
} = {}): void {
  const { tabIndex = 0, role, ariaLabel } = options;

  element.tabIndex = tabIndex;

  if (role) {
    element.setAttribute('role', role);
  }

  if (ariaLabel) {
    element.setAttribute('aria-label', ariaLabel);
  }
}

// Utility function to create keyboard navigation for custom components
export function createKeyboardNavigationGroup(
  container: HTMLElement,
  options: {
    direction: 'horizontal' | 'vertical' | 'grid';
    wrap: boolean;
    activateOnFocus: boolean;
  }
) {
  const { direction, wrap, activateOnFocus } = options;

  const handleKeyDown = (event: KeyboardEvent) => {
    const focusableElements = Array.from(
      container.querySelectorAll(FOCUSABLE_SELECTORS)
    ) as HTMLElement[];

    const currentIndex = focusableElements.indexOf(event.target as HTMLElement);
    if (currentIndex === -1) return;

    let nextIndex = currentIndex;

    switch (event.key) {
      case KEY_CODES.ARROW_RIGHT:
        if (direction === 'horizontal' || direction === 'grid') {
          nextIndex = wrap
            ? (currentIndex + 1) % focusableElements.length
            : Math.min(currentIndex + 1, focusableElements.length - 1);
          event.preventDefault();
        }
        break;

      case KEY_CODES.ARROW_LEFT:
        if (direction === 'horizontal' || direction === 'grid') {
          nextIndex = wrap
            ? (currentIndex - 1 + focusableElements.length) % focusableElements.length
            : Math.max(currentIndex - 1, 0);
          event.preventDefault();
        }
        break;

      case KEY_CODES.ARROW_DOWN:
        if (direction === 'vertical' || direction === 'grid') {
          nextIndex = wrap
            ? (currentIndex + 1) % focusableElements.length
            : Math.min(currentIndex + 1, focusableElements.length - 1);
          event.preventDefault();
        }
        break;

      case KEY_CODES.ARROW_UP:
        if (direction === 'vertical' || direction === 'grid') {
          nextIndex = wrap
            ? (currentIndex - 1 + focusableElements.length) % focusableElements.length
            : Math.max(currentIndex - 1, 0);
          event.preventDefault();
        }
        break;

      case KEY_CODES.HOME:
        nextIndex = 0;
        event.preventDefault();
        break;

      case KEY_CODES.END:
        nextIndex = focusableElements.length - 1;
        event.preventDefault();
        break;
    }

    if (nextIndex !== currentIndex && focusableElements[nextIndex]) {
      focusableElements[nextIndex].focus();

      if (activateOnFocus) {
        focusableElements[nextIndex].click();
      }
    }
  };

  container.addEventListener('keydown', handleKeyDown);

  // Return cleanup function
  return () => {
    container.removeEventListener('keydown', handleKeyDown);
  };
}

export default KeyboardNavigationManager;