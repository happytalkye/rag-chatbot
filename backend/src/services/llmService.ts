import { RAGService } from './ragService';

export interface Message {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatContext {
  messages: Message[];
  sessionId: string;
}

export class LLMService {
  private contexts: Map<string, ChatContext> = new Map();

  constructor(private ragService: RAGService) {
    console.log('✅ LLM Service initialized (RAG-only mode)');
  }

  getOrCreateContext(sessionId: string): ChatContext {
    if (!this.contexts.has(sessionId)) {
      this.contexts.set(sessionId, {
        sessionId,
        messages: [
          {
            role: 'system',
            content: '해피톡 서비스 도우미입니다.'
          }
        ]
      });
    }
    return this.contexts.get(sessionId)!;
  }

  async generateResponse(sessionId: string, userMessage: string): Promise<string> {
    try {
      // 1. RAG로 관련 문서 검색
      console.log(`Searching for: "${userMessage}"`);
      const searchResults = await this.ragService.search(userMessage, 3);
      
      // 2. 대화 컨텍스트 가져오기
      const context = this.getOrCreateContext(sessionId);
      
      // 사용자 메시지 추가
      context.messages.push({
        role: 'user',
        content: userMessage
      });

      // 3. RAG 기반 응답 생성
      let response: string;
      
      if (searchResults.length === 0) {
        response = '죄송합니다. 해당 질문에 대한 정보를 찾을 수 없습니다. 다른 질문을 해주시거나, 더 구체적으로 질문해주세요.';
      } else {
        // 가장 관련성 높은 결과 사용
        const topResults = searchResults.slice(0, 2);
        
        response = `"${userMessage}"에 대한 답변입니다:\n\n`;
        
        topResults.forEach((result, index) => {
          response += `${result.content}\n\n`;
        });
        
        // 출처 정보 추가
        const sources = [...new Set(topResults.map(r => r.metadata.source || 'Unknown'))];
        response += `💡 참고 문서: ${sources.join(', ')}`;
        
        // 추가 도움말
        response += '\n\n다른 궁금하신 점이 있으시면 말씀해주세요!';
      }

      // 응답을 컨텍스트에 추가
      context.messages.push({
        role: 'assistant',
        content: response
      });

      // 컨텍스트 크기 관리
      if (context.messages.length > 11) {
        context.messages = [
          context.messages[0],
          ...context.messages.slice(-10)
        ];
      }

      console.log(`Generated response for session ${sessionId}`);
      return response;
      
    } catch (error) {
      console.error('Response generation error:', error);
      return '죄송합니다. 응답 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.';
    }
  }

  clearContext(sessionId: string): void {
    this.contexts.delete(sessionId);
    console.log(`Context cleared for session ${sessionId}`);
  }
}
