export interface PersonalityProfile {
  agentName: string;
  tone: 'formal' | 'friendly' | 'casual';
  useEmojis: boolean;
  typingSpeedCps: number;
  askBeforeAnswering: boolean;
  maxMessagesPerResponse: number;
}

export const DEFAULT_FORMAL: PersonalityProfile = {
  agentName: 'Porteiro',
  tone: 'formal',
  useEmojis: false,
  typingSpeedCps: 25,
  askBeforeAnswering: false,
  maxMessagesPerResponse: 3,
};

export const DEFAULT_FRIENDLY: PersonalityProfile = {
  agentName: 'Mari',
  tone: 'friendly',
  useEmojis: true,
  typingSpeedCps: 35,
  askBeforeAnswering: true,
  maxMessagesPerResponse: 4,
};

export const DEFAULT_CASUAL: PersonalityProfile = {
  agentName: 'Carlos',
  tone: 'casual',
  useEmojis: true,
  typingSpeedCps: 45,
  askBeforeAnswering: true,
  maxMessagesPerResponse: 5,
};
