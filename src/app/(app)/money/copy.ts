/** Copies text; falls back to selecting it where the clipboard API is blocked (some Android WebViews). */
export async function copyText(
  text: string,
  fallback?: HTMLTextAreaElement | HTMLInputElement | null,
) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    if (!fallback) return false;
    fallback.select();
    return document.execCommand("copy");
  }
}
