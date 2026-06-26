import { IMessageSender } from '../../../../shared/contracts/IMessageSender';
import { IConversationStateStore } from '../../../../lib/conversation-state/IConversationStateStore';
import { MessageSequence } from '../../models/AgentDTOs';
import { PersonalityProfile } from '../../../../shared/contracts/PersonalityProfile';

export interface DispatchOptions {
  to: string;
  wamid: string;
  sequence: MessageSequence;
  personality: PersonalityProfile;
  stateStore: IConversationStateStore;
  tenantId: string;
}

const MIN_PAUSE_MS = 800;
const MAX_PAUSE_MS = 4500;
const MAX_SEQUENCE_TIME_MS = 20_000;

class MessageDispatcherService {
  constructor(private metaSenderService: IMessageSender) {}

  async dispatch(opts: DispatchOptions): Promise<void> {
    const { to, wamid, sequence, personality, stateStore, tenantId } = opts;

    // Fire-and-forget: read receipt (blue checkmarks)
    void this.metaSenderService.sendReadReceipt(wamid).catch((err: unknown) => {
      console.error('[MessageDispatcher] Failed to send read receipt:', err);
    });

    // Apply maxMessagesPerResponse cap + filter empty texts (defensive guard)
    const capped = sequence.messages
      .filter((m) => m.text.trim().length > 0)
      .slice(0, personality.maxMessagesPerResponse);

    // Apply total sequence time guard (drop excess if sum > 20s)
    const messages: Array<{ text: string }> = [];
    let totalPauseMs = 0;

    for (const msg of capped) {
      const pause = this.calculatePause(msg.text, personality.typingSpeedCps);

      if (totalPauseMs + pause > MAX_SEQUENCE_TIME_MS && messages.length > 0) {
        break;
      }

      messages.push(msg);
      totalPauseMs += pause;
    }

    for (let i = 0; i < messages.length; i++) {
      const msg = messages[i];
      const isFirst = i === 0;

      if (isFirst) {
        await this.metaSenderService.sendTextOrFallback(to, msg.text, stateStore, tenantId);
      } else {
        await this.metaSenderService.sendText(to, msg.text);
      }

      // Pause after each message except the last
      if (i < messages.length - 1) {
        const pause = this.calculatePause(messages[i + 1].text, personality.typingSpeedCps);

        await this.sleep(pause);
      }
    }
  }

  private calculatePause(text: string, cps: number): number {
    const raw = Math.ceil(text.length / cps) * 1000;

    return Math.min(Math.max(raw, MIN_PAUSE_MS), MAX_PAUSE_MS);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

export default MessageDispatcherService;
