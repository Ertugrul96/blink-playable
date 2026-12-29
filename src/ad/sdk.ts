interface Mraid {
  getState(): string;
  isViewable(): boolean;
  addEventListener(event: string, listener: (value?: unknown) => void): void;
  open(url: string): void;
}

declare global {
  interface Window {
    mraid?: Mraid;
    FbPlayableAd?: { onCTAClick(): void };
    ExitApi?: { exit(): void };
  }
}

/** Resolves once the ad container is ready and on screen. Outside an ad it resolves at once. */
export function whenViewable(): Promise<void> {
  const mraid = window.mraid;
  if (!mraid) return Promise.resolve();
  return new Promise((resolve) => {
    const check = () => {
      if (mraid.isViewable()) resolve();
      else mraid.addEventListener('viewableChange', (visible) => { if (visible) resolve(); });
    };
    if (mraid.getState() === 'loading') mraid.addEventListener('ready', check);
    else check();
  });
}

/** Calls the network's own exit. Returns false on a plain web page, where the link should just work. */
export function networkExit(url: string): boolean {
  if (window.mraid) window.mraid.open(url);
  else if (window.FbPlayableAd) window.FbPlayableAd.onCTAClick();
  else if (window.ExitApi) window.ExitApi.exit();
  else return false;
  return true;
}
