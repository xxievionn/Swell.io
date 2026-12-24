// Where online accounts live: the owner's own Firebase project. These values are public by design (they are in every page that uses
// Firebase); what anybody may read or write is decided by firestore.rules. null: no online accounts, everything stays in the browser.
export interface CloudConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId?: string;
}
export const CLOUD: CloudConfig | null = (window as any).__cloud ?? null;
