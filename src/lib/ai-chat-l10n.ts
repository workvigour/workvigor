/**
 * Localized strings for the floating `AIChat` widget (rendered by `Layout.astro` on
 * every page). The English source lives here; machine translations live in
 * `ai-chat-l10n-mt.ts`.
 *
 * The four hint chips carry two strings each: the visible label and the question the
 * chip puts into the input box (`data-hint`), so both are translated — otherwise the
 * input would still show English after the user taps a localized chip.
 */
export interface AiChatHint {
  label: string;
  prompt: string;
}

export interface AiChatText {
  title: string;
  subtitle: string;
  openLabel: string;
  closeLabel: string;
  welcome: string;
  placeholder: string;
  thinking: string;
  sources: string;
  error: string;
  networkError: string;
  keywordNote: string;
  hints: AiChatHint[];
}

export const AI_CHAT_EN: AiChatText = {
  title: 'Workvigor Workwear Assistant',
  subtitle: 'Tell me your job, hazards & preferences — I will suggest workwear, sizes & care',
  openLabel: 'Open AI chat',
  closeLabel: 'Close',
  welcome:
    'Tell me what you do, the conditions you work in, and what matters most to you — I will recommend workwear, sizing, and care tips.',
  placeholder: 'Type your question...',
  thinking: 'Thinking...',
  sources: 'Sources:',
  error: "Sorry, I couldn't process that request.",
  networkError: 'Network error. Please try again.',
  keywordNote: 'Answered by keyword search — AI answers are available for selected languages.',
  hints: [
    {
      label: 'Hi-vis for construction',
      prompt: 'What high-visibility workwear do you recommend for road construction?',
    },
    {
      label: 'Flame-resistant gear',
      prompt: 'I work around welding sparks. Which flame-resistant clothing should I wear?',
    },
    {
      label: 'Winter warehouse work',
      prompt: 'What warm, durable workwear is best for unheated warehouse work in winter?',
    },
    { label: 'Compare products', prompt: 'Compare your high-visibility hoodie versus your flame-resistant henley.' },
  ],
};
