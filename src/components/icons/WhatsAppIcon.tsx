/** WhatsApp brand-only exception to Solar; see evidence/UI-D1/HANDOFF.md. */
export function WhatsAppIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.7 15L2 22l5.1-1.3A10 10 0 1 0 12 2Zm0 18a8 8 0 0 1-4.4-1.3l-.3-.2-2.5.7.7-2.4-.2-.4A8 8 0 1 1 12 20Zm4.5-6.2c-.3-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.2l-.7.8c-.1.2-.3.2-.6.1a7 7 0 0 1-3.3-2.9c-.2-.3 0-.4.1-.5l.5-.6c.1-.2.2-.3.1-.5L9.5 8c-.1-.3-.3-.3-.5-.3h-.5c-.2 0-.5.1-.7.3-.2.3-.8.8-.8 1.9s.8 2.2.9 2.4c.1.1 1.7 2.6 4.2 3.7 1.9.8 2.6.7 3.3.6.5-.1 1.4-.6 1.6-1.2.2-.5.2-1 .1-1.1l-.6-.5Z" />
    </svg>
  );
}
