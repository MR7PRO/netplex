export const MESSAGE_PAGE_SIZE = 40;
export const MESSAGE_MAX_LENGTH = 2000;
export interface ThreadMessage {
  id: string; sender_id: string; body: string; created_at: string; read_at: string | null;
}
export interface OutgoingMessage extends ThreadMessage { state: 'sending' | 'failed' }
export const mergeMessages = (pages: ThreadMessage[][]): ThreadMessage[] =>
  [...new Map(pages.flat().map(message => [message.id, message])).values()]
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
export const canSendMessage = (body: string) => body.trim().length > 0 && body.trim().length <= MESSAGE_MAX_LENGTH;
export const offerDecisionAllowed = (status: string, isSeller: boolean) => isSeller && status === 'pending';
export const offerDealAllowed = (status: string, isParticipant: boolean) => isParticipant && status === 'accepted';
export const offerStatusLabel = (status: string) => ({pending: 'بانتظار البائع', accepted: 'مقبول', rejected: 'مرفوض'}[status] ?? status);
