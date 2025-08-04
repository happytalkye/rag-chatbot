import { RAGService } from "./ragService";
import { GoogleGenerativeAI } from "@google/generative-ai";

export interface Message {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatContext {
  messages: Message[];
  sessionId: string;
}

export class LLMService {
  private genAI: GoogleGenerativeAI | null = null;
  private model: any = null;
  private contexts: Map<string, ChatContext> = new Map();

  constructor(private ragService: RAGService) {
    // Gemini API 초기화
    if (process.env.GEMINI_API_KEY) {
      this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
      this.model = this.genAI.getGenerativeModel({ model: "gemini-pro" });
      console.log("✅ Gemini API initialized");
    } else {
      console.log("⚠️ No Gemini API key found, using simple response mode");
    }
  }

  getOrCreateContext(sessionId: string): ChatContext {
    if (!this.contexts.has(sessionId)) {
      this.contexts.set(sessionId, {
        sessionId,
        messages: [
          {
            role: "system",
            content: `당신은 해피톡 서비스에 대한 전문 상담원입니다. 
사용자의 질문에 대해 제공된 문서 정보를 바탕으로 정확하고 친절하게 답변해주세요.
답변할 때는 다음 사항을 지켜주세요:
1. 제공된 문서 정보를 바탕으로 답변하세요
2. 모르는 내용은 추측하지 말고 모른다고 답변하세요
3. 친절하고 전문적인 톤을 유지하세요
4. 필요한 경우 단계별로 설명하세요`,
          },
        ],
      });
    }
    return this.contexts.get(sessionId)!;
  }

  async generateResponse(
    sessionId: string,
    userMessage: string
  ): Promise<string> {
    try {
      // 1. RAG로 관련 문서 검색
      const searchResults = await this.ragService.search(userMessage, 5);
      const ragContext = this.ragService.formatContext(searchResults);

      // 2. 대화 컨텍스트 가져오기
      const context = this.getOrCreateContext(sessionId);

      // 3. 프롬프트 생성
      const prompt = `
사용자 질문: ${userMessage}

관련 문서 정보:
${ragContext}

위 문서 정보를 참고하여 사용자의 질문에 친절하고 정확하게 답변해주세요.
문서에 없는 내용은 추측하지 말고, 문서 내용을 기반으로만 답변하세요.`;

      // 사용자 메시지 추가
      context.messages.push({
        role: "user",
        content: userMessage,
      });

      // 4. Gemini API로 응답 생성
      let response: string;

      if (this.model) {
        try {
          // Gemini에 전송할 대화 기록 준비
          const chatHistory = context.messages
            .filter((msg) => msg.role !== "system")
            .map((msg) => ({
              role: msg.role === "user" ? "user" : "model",
              parts: msg.role === "user" ? msg.content : msg.content,
            }));

          // 현재 프롬프트와 함께 전송
          const result = await this.model.generateContent(prompt);
          response = result.response.text();
        } catch (geminiError: any) {
          console.error("Gemini API error:", geminiError);
          // Gemini 에러 시 단순 응답으로 폴백
          response = this.generateSimpleResponse(userMessage, ragContext);
        }
      } else {
        // Gemini API가 없는 경우 단순 응답 생성
        response = this.generateSimpleResponse(userMessage, ragContext);
      }

      // 응답을 컨텍스트에 추가
      context.messages.push({
        role: "assistant",
        content: response,
      });

      // 컨텍스트 크기 관리
      if (context.messages.length > 11) {
        context.messages = [
          context.messages[0],
          ...context.messages.slice(-10),
        ];
      }

      return response;
    } catch (error) {
      console.error("LLM generation error:", error);
      return "죄송합니다. 일시적인 오류가 발생했습니다. 잠시 후 다시 시도해주세요.";
    }
  }

  private generateSimpleResponse(query: string, context: string): string {
    if (context === "관련 문서를 찾을 수 없습니다.") {
      return "죄송합니다. 해당 질문에 대한 정보를 찾을 수 없습니다. 다른 질문을 해주시거나, 더 구체적으로 질문해주세요.";
    }

    return `다음은 "${query}"에 대한 정보입니다:\n\n${context}\n\n더 궁금한 점이 있으시면 말씀해주세요.`;
  }

  clearContext(sessionId: string): void {
    this.contexts.delete(sessionId);
  }
}
