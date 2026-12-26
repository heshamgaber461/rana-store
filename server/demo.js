// This system starts on real data, so there is no sample data to load or reset.
export const demoState = () => ({ state: 'done', next: 0, steps: 0, at: '' });
export const demoStep = () => demoState();
export const resetPreview = () => [];
export const resetForReal = () => ({ kept: 0 });
