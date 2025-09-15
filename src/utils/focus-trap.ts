// Focus Trap Management for Modal Interfaces
// Date: 2025-09-14
// Phase: Phase 3.7

import { useEffect, useRef, useCallback } from 'preact/hooks';
import { FOCUSABLE_SELECTORS } from './keyboard-nav';

// Focus trap configuration
export interface FocusTrapConfig {
  enabled: boolean;
  autoFocus: boolean;
  returnFocus: boolean;
  allowOutsideClick: boolean;
  escapeToClose: boolean;
  clickOutsideToClose: boolean;
  preventScrolling: boolean;
  restoreScroll: boolean;
  pauseOtherTraps: boolean;
}

// Focus trap state
interface FocusTrapState {
  isActive: boolean;
  container: HTMLElement | null;
  previouslyFocused: HTMLElement | null;
  firstFocusable: HTMLElement | null;
  lastFocusable: HTMLElement | null;
  focusableElements: HTMLElement[];
  scrollPosition: { x: number; y: number };
}

// Focus trap event handlers
export interface FocusTrapHandlers {
  onActivate?: () => void;
  onDeactivate?: () => void;
  onFocusIn?: (event: FocusEvent) => void;
  onFocusOut?: (event: FocusEvent) => void;
  onEscape?: (event: KeyboardEvent) => void;
  onClickOutside?: (event: MouseEvent) => void;
}

// Focus Trap Manager
export class FocusTrapManager {
  private config: FocusTrapConfig;
  private state: FocusTrapState;
  private handlers: FocusTrapHandlers = {};
  private eventListeners: (() => void)[] = [];
  private mutationObserver: MutationObserver | null = null;

  // Static registry for managing multiple traps
  private static activeTrap: FocusTrapManager | null = null;
  private static pausedTraps: FocusTrapManager[] = [];

  constructor(container: HTMLElement, config: Partial<FocusTrapConfig> = {}) {
    this.config = {
      enabled: true,
      autoFocus: true,
      returnFocus: true,
      allowOutsideClick: false,
      escapeToClose: true,
      clickOutsideToClose: false,
      preventScrolling: true,
      restoreScroll: true,
      pauseOtherTraps: true,
      ...config
    };

    this.state = {
      isActive: false,
      container,
      previouslyFocused: null,
      firstFocusable: null,
      lastFocusable: null,
      focusableElements: [],
      scrollPosition: { x: 0, y: 0 }
    };

    this.updateFocusableElements();
    this.setupMutationObserver();
  }

  // Activate the focus trap
  public activate(): void {
    if (this.state.isActive || !this.config.enabled) return;

    // Handle other traps
    if (this.config.pauseOtherTraps && FocusTrapManager.activeTrap) {
      FocusTrapManager.pausedTraps.push(FocusTrapManager.activeTrap);
      FocusTrapManager.activeTrap.pause();
    }

    // Store current focus and scroll position
    this.state.previouslyFocused = document.activeElement as HTMLElement;
    if (this.config.preventScrolling || this.config.restoreScroll) {
      this.state.scrollPosition = {
        x: window.pageXOffset,
        y: window.pageYOffset
      };
    }

    // Prevent body scrolling
    if (this.config.preventScrolling) {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    }

    // Update focusable elements
    this.updateFocusableElements();

    // Set up event listeners
    this.attachEventListeners();

    // Focus first element
    if (this.config.autoFocus && this.state.firstFocusable) {
      this.focusElement(this.state.firstFocusable);
    }

    // Update state
    this.state.isActive = true;
    FocusTrapManager.activeTrap = this;

    // Call handler
    this.handlers.onActivate?.();

    // Announce to screen readers
    this.announceActivation();
  }

  // Deactivate the focus trap
  public deactivate(): void {
    if (!this.state.isActive) return;

    // Remove event listeners
    this.removeEventListeners();

    // Restore focus
    if (this.config.returnFocus && this.state.previouslyFocused) {
      this.focusElement(this.state.previouslyFocused);
    }

    // Restore scrolling
    if (this.config.preventScrolling) {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }

    if (this.config.restoreScroll) {
      window.scrollTo(this.state.scrollPosition.x, this.state.scrollPosition.y);
    }

    // Update state
    this.state.isActive = false;
    if (FocusTrapManager.activeTrap === this) {
      FocusTrapManager.activeTrap = null;
    }

    // Restore previously paused trap
    const pausedTrap = FocusTrapManager.pausedTraps.pop();
    if (pausedTrap) {
      pausedTrap.resume();
    }

    // Call handler
    this.handlers.onDeactivate?.();

    // Announce to screen readers
    this.announceDeactivation();
  }

  // Pause the focus trap (when another trap becomes active)
  private pause(): void {
    if (!this.state.isActive) return;

    this.removeEventListeners();
    this.state.isActive = false;
  }

  // Resume the focus trap (when a higher trap is deactivated)
  private resume(): void {
    if (this.state.isActive) return;

    this.updateFocusableElements();
    this.attachEventListeners();
    this.state.isActive = true;
    FocusTrapManager.activeTrap = this;

    // Refocus if needed
    if (!this.state.container!.contains(document.activeElement)) {
      if (this.state.firstFocusable) {
        this.focusElement(this.state.firstFocusable);
      }
    }
  }

  // Update the list of focusable elements
  private updateFocusableElements(): void {
    if (!this.state.container) return;

    const elements = Array.from(
      this.state.container.querySelectorAll(FOCUSABLE_SELECTORS)
    ) as HTMLElement[];

    // Filter visible and enabled elements
    this.state.focusableElements = elements.filter(element => {
      const style = getComputedStyle(element);
      return (
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        !element.hasAttribute('disabled') &&
        !element.hasAttribute('aria-hidden') &&
        element.tabIndex >= 0
      );
    });

    this.state.firstFocusable = this.state.focusableElements[0] || null;
    this.state.lastFocusable = this.state.focusableElements[this.state.focusableElements.length - 1] || null;
  }

  // Set up mutation observer to track DOM changes
  private setupMutationObserver(): void {
    if (!this.state.container || !('MutationObserver' in window)) return;

    this.mutationObserver = new MutationObserver(() => {
      if (this.state.isActive) {
        this.updateFocusableElements();
      }
    });

    this.mutationObserver.observe(this.state.container, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled', 'aria-hidden', 'tabindex', 'style']
    });
  }

  // Attach event listeners
  private attachEventListeners(): void {
    if (!this.state.container) return;

    const listeners: Array<{ element: EventTarget; event: string; handler: EventListener; options?: any }> = [
      {
        element: document,
        event: 'focusin',
        handler: this.handleFocusIn.bind(this)
      },
      {
        element: document,
        event: 'keydown',
        handler: this.handleKeyDown.bind(this)
      }
    ];

    if (this.config.clickOutsideToClose || !this.config.allowOutsideClick) {
      listeners.push({
        element: document,
        event: 'mousedown',
        handler: this.handleMouseDown.bind(this)
      });
    }

    listeners.forEach(({ element, event, handler, options }) => {
      element.addEventListener(event, handler, options);
      this.eventListeners.push(() => element.removeEventListener(event, handler));
    });
  }

  // Remove event listeners
  private removeEventListeners(): void {
    this.eventListeners.forEach(cleanup => cleanup());
    this.eventListeners = [];
  }

  // Handle focus events
  private handleFocusIn(event: FocusEvent): void {
    if (!this.state.isActive || !this.state.container) return;

    const target = event.target as HTMLElement;

    // Allow focus within the container
    if (this.state.container.contains(target)) {
      this.handlers.onFocusIn?.(event);
      return;
    }

    // Redirect focus to the container if outside
    event.preventDefault();

    if (this.state.firstFocusable) {
      this.focusElement(this.state.firstFocusable);
    } else {
      // Focus the container itself if no focusable elements
      this.focusElement(this.state.container);
    }

    this.handlers.onFocusOut?.(event);
  }

  // Handle keyboard events
  private handleKeyDown(event: KeyboardEvent): void {
    if (!this.state.isActive) return;

    switch (event.key) {
      case 'Tab':
        this.handleTabKey(event);
        break;
      case 'Escape':
        if (this.config.escapeToClose) {
          event.preventDefault();
          this.handlers.onEscape?.(event);
          this.deactivate();
        }
        break;
    }
  }

  // Handle Tab key for focus cycling
  private handleTabKey(event: KeyboardEvent): void {
    if (!this.state.firstFocusable || !this.state.lastFocusable) {
      event.preventDefault();
      return;
    }

    const isShiftTab = event.shiftKey;
    const activeElement = document.activeElement as HTMLElement;

    if (isShiftTab) {
      // Shift+Tab: moving backwards
      if (activeElement === this.state.firstFocusable) {
        event.preventDefault();
        this.focusElement(this.state.lastFocusable);
      }
    } else {
      // Tab: moving forwards
      if (activeElement === this.state.lastFocusable) {
        event.preventDefault();
        this.focusElement(this.state.firstFocusable);
      }
    }
  }

  // Handle mouse events
  private handleMouseDown(event: MouseEvent): void {
    if (!this.state.isActive || !this.state.container) return;

    const target = event.target as HTMLElement;

    // Check if click is outside the container
    if (!this.state.container.contains(target)) {
      if (this.config.clickOutsideToClose) {
        this.handlers.onClickOutside?.(event);
        this.deactivate();
      } else if (!this.config.allowOutsideClick) {
        event.preventDefault();
        event.stopPropagation();

        // Refocus the last focused element in the trap
        if (this.state.container.contains(document.activeElement)) {
          // Keep current focus
        } else if (this.state.firstFocusable) {
          this.focusElement(this.state.firstFocusable);
        }
      }
    }
  }

  // Focus an element safely
  private focusElement(element: HTMLElement): void {
    try {
      element.focus();

      // Scroll the element into view if needed
      if ('scrollIntoViewIfNeeded' in element) {
        (element as any).scrollIntoViewIfNeeded();
      } else {
        element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    } catch (error) {
      console.warn('Focus trap: Failed to focus element', error);
    }
  }

  // Screen reader announcements
  private announceActivation(): void {
    this.announce('Dialog opened');
  }

  private announceDeactivation(): void {
    this.announce('Dialog closed');
  }

  private announce(message: string): void {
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
      if (announcement.parentNode) {
        announcement.parentNode.removeChild(announcement);
      }
    }, 1000);
  }

  // Public API methods
  public setHandlers(handlers: Partial<FocusTrapHandlers>): void {
    this.handlers = { ...this.handlers, ...handlers };
  }

  public isActive(): boolean {
    return this.state.isActive;
  }

  public getContainer(): HTMLElement | null {
    return this.state.container;
  }

  public getFocusableElements(): HTMLElement[] {
    return [...this.state.focusableElements];
  }

  public focusFirst(): void {
    if (this.state.firstFocusable) {
      this.focusElement(this.state.firstFocusable);
    }
  }

  public focusLast(): void {
    if (this.state.lastFocusable) {
      this.focusElement(this.state.lastFocusable);
    }
  }

  public updateConfig(config: Partial<FocusTrapConfig>): void {
    this.config = { ...this.config, ...config };
  }

  public destroy(): void {
    if (this.state.isActive) {
      this.deactivate();
    }

    this.removeEventListeners();

    if (this.mutationObserver) {
      this.mutationObserver.disconnect();
      this.mutationObserver = null;
    }

    // Remove from static registry
    if (FocusTrapManager.activeTrap === this) {
      FocusTrapManager.activeTrap = null;
    }

    FocusTrapManager.pausedTraps = FocusTrapManager.pausedTraps.filter(trap => trap !== this);
  }

  // Static utility methods
  public static getActiveTrap(): FocusTrapManager | null {
    return FocusTrapManager.activeTrap;
  }

  public static isAnyTrapActive(): boolean {
    return FocusTrapManager.activeTrap !== null;
  }

  public static deactivateAll(): void {
    if (FocusTrapManager.activeTrap) {
      FocusTrapManager.activeTrap.deactivate();
    }
    FocusTrapManager.pausedTraps.forEach(trap => trap.deactivate());
    FocusTrapManager.pausedTraps = [];
  }
}

// React hook for focus trap
export function useFocusTrap(
  containerRef: React.RefObject<HTMLElement>,
  isActive: boolean,
  config?: Partial<FocusTrapConfig>
): {
  focusTrap: FocusTrapManager | null;
  activate: () => void;
  deactivate: () => void;
} {
  const focusTrapRef = useRef<FocusTrapManager | null>(null);

  // Initialize focus trap
  useEffect(() => {
    if (containerRef.current) {
      focusTrapRef.current = new FocusTrapManager(containerRef.current, config);
    }

    return () => {
      if (focusTrapRef.current) {
        focusTrapRef.current.destroy();
      }
    };
  }, [containerRef.current]);

  // Activate/deactivate based on isActive prop
  useEffect(() => {
    if (!focusTrapRef.current) return;

    if (isActive) {
      focusTrapRef.current.activate();
    } else {
      focusTrapRef.current.deactivate();
    }
  }, [isActive]);

  const activate = useCallback(() => {
    focusTrapRef.current?.activate();
  }, []);

  const deactivate = useCallback(() => {
    focusTrapRef.current?.deactivate();
  }, []);

  return {
    focusTrap: focusTrapRef.current,
    activate,
    deactivate
  };
}

// Hook for modal dialogs with focus trap
export function useModalFocusTrap(
  isOpen: boolean,
  modalRef: React.RefObject<HTMLElement>,
  config?: Partial<FocusTrapConfig>,
  handlers?: Partial<FocusTrapHandlers>
) {
  const focusTrap = useFocusTrap(modalRef, isOpen, {
    autoFocus: true,
    returnFocus: true,
    escapeToClose: true,
    clickOutsideToClose: true,
    preventScrolling: true,
    restoreScroll: true,
    ...config
  });

  // Set handlers
  useEffect(() => {
    if (focusTrap.focusTrap && handlers) {
      focusTrap.focusTrap.setHandlers(handlers);
    }
  }, [focusTrap.focusTrap, handlers]);

  return focusTrap;
}

// Hook for accessible dropdown/menu focus management
export function useDropdownFocusTrap(
  isOpen: boolean,
  dropdownRef: React.RefObject<HTMLElement>,
  triggerRef: React.RefObject<HTMLElement>
) {
  const focusTrap = useFocusTrap(dropdownRef, isOpen, {
    autoFocus: true,
    returnFocus: false, // We'll handle this manually
    escapeToClose: true,
    clickOutsideToClose: true,
    preventScrolling: false,
    pauseOtherTraps: false
  });

  // Custom return focus to trigger
  useEffect(() => {
    if (!isOpen && triggerRef.current) {
      triggerRef.current.focus();
    }
  }, [isOpen, triggerRef]);

  return focusTrap;
}

// Utility function to create a simple focus trap
export function createFocusTrap(
  container: HTMLElement,
  config?: Partial<FocusTrapConfig>
): FocusTrapManager {
  return new FocusTrapManager(container, config);
}

// Utility to check if an element is currently trapped
export function isFocusTrapped(element: HTMLElement): boolean {
  const activeTrap = FocusTrapManager.getActiveTrap();
  if (!activeTrap) return false;

  const container = activeTrap.getContainer();
  return container ? container.contains(element) : false;
}

// Global escape handler for focus traps
export function setupGlobalEscapeHandler(): () => void {
  const handleEscape = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && FocusTrapManager.isAnyTrapActive()) {
      const activeTrap = FocusTrapManager.getActiveTrap();
      if (activeTrap) {
        activeTrap.deactivate();
      }
    }
  };

  document.addEventListener('keydown', handleEscape);

  return () => {
    document.removeEventListener('keydown', handleEscape);
  };
}

export default FocusTrapManager;