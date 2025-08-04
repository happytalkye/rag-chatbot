import { Server, Socket } from "socket.io";
import { getServices } from "./index";
import { v4 as uuidv4 } from "uuid";

interface ChatMessage {
  id: string;
  content: string;
  role: "user" | "assistant";
  timestamp: Date;
}

export function setupSocketHandlers(io: Server) {
  io.on("connection", (socket: Socket) => {
    console.log(`👤 User connected: ${socket.id}`);

    // 세션 ID 생성
    const sessionId = uuidv4();
    socket.data.sessionId = sessionId;

    // 연결 확인 메시지
    socket.emit("connected", {
      sessionId,
      message: "안녕하세요! 해피톡 도우미입니다. 무엇을 도와드릴까요?",
    });

    // 메시지 수신 처리
    socket.on("message", async (data: { content: string }) => {
      try {
        const { llmService } = getServices();

        // 사용자 메시지 전송 확인
        const userMessage: ChatMessage = {
          id: uuidv4(),
          content: data.content,
          role: "user",
          timestamp: new Date(),
        };

        socket.emit("message", userMessage);

        // 타이핑 상태 전송
        socket.emit("typing", { isTyping: true });

        // AI 응답 생성
        const response = await llmService.generateResponse(
          sessionId,
          data.content
        );

        // AI 응답 전송
        const assistantMessage: ChatMessage = {
          id: uuidv4(),
          content: response,
          role: "assistant",
          timestamp: new Date(),
        };

        socket.emit("typing", { isTyping: false });
        socket.emit("message", assistantMessage);
      } catch (error) {
        console.error("Message handling error:", error);
        socket.emit("error", {
          message: "메시지 처리 중 오류가 발생했습니다.",
        });
      }
    });

    // 대화 초기화
    socket.on("clear", () => {
      const { llmService } = getServices();
      llmService.clearContext(sessionId);

      socket.emit("cleared", {
        message: "대화가 초기화되었습니다. 무엇을 도와드릴까요?",
      });
    });

    // 연결 해제
    socket.on("disconnect", () => {
      console.log(`👋 User disconnected: ${socket.id}`);
      const { llmService } = getServices();
      llmService.clearContext(sessionId);
    });
  });
}
