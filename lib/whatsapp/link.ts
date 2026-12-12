/**
 * Builds a WhatsApp deep link. The app does NOT send messages automatically;
 * it opens WhatsApp with a prefilled message for the user to send.
 */
export function buildWhatsAppLink(phoneE164: string, message: string): string {
  const digits = phoneE164.replace(/[^\d]/g, "");
  const text = encodeURIComponent(message);
  return `https://wa.me/${digits}?text=${text}`;
}

export function buildWhatsAppShareLink(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function buildInviteMessage(params: { name: string; inviteUrl: string; roomName: string }): string {
  return `Hi ${params.name}, you're invited to join "${params.roomName}" Secret Santa. Please complete your details and wishlist here: ${params.inviteUrl}`;
}

export function buildGroupInviteMessage(params: { inviteUrl: string; roomName: string; groupName: string }): string {
  return `You're invited to join "${params.roomName}" (${params.groupName}) Secret Santa on MistleMatch! Add your details and wishlist here: ${params.inviteUrl}`;
}

export function buildReminderMessage(params: { name: string; linkUrl: string; roomName: string }): string {
  return `Hello ${params.name}, we're preparing for our "${params.roomName}" Secret Santa exchange. Please complete your registration and wishlist here: ${params.linkUrl}`;
}

export function buildMatchMessage(params: { name: string; matchUrl: string; roomName: string }): string {
  return `Hi ${params.name}, your Secret Santa match for "${params.roomName}" is ready. View your private match here: ${params.matchUrl}`;
}
