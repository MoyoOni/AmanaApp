import { toast } from 'sonner';

import { errorMessage } from './api';

// Opens a file whose address must be asked for first
export async function openLink(getUrl: () => Promise<string>) {
  // Opened before the link is known, because browsers block a new tab that comes later
  const tab = window.open('', '_blank');
  try {
    const url = await getUrl();
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.location.assign(url);
    }
  } catch (error) {
    tab?.close();
    toast.error(errorMessage(error, 'This file could not be opened. Please try again.'));
  }
}
