import { ILLMService } from '../../modules/agent/llm/interfaces/ILLMService';
import { LLMResponse } from '../../modules/agent/models/AgentDTOs';

export class FakeLLMService implements ILLMService {

    public callCount = 0;

    constructor(private responses: LLMResponse[]) {}

    async chat(): Promise<LLMResponse> {

        this.callCount += 1;

        const next = this.responses.shift();

        if (!next) throw new Error('FakeLLMService: no more responses queued');

        return next;
    }
}
