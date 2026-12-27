export type SourceLabel = 'company' | 'ai' | 'escalation';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source?: SourceLabel;
  time: string;
}

export function nowTime(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
