import React, { useState, useEffect, useRef } from "react";
import io, { Socket } from "socket.io-client";
import MessageList from "./MessageList";
import MessageInput from "./MessageInput";
import { Message } from "../types";

const ChatContainer: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [sessionId, setSessionId] = useState<string>("");
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    // Socket.io 연결
    const socket = io("http://localhost:3001", {
      transports: ["websocket"],
    });

    socketRef.current = socket;

    // 연결 이벤트
    socket.on("connected", (data) => {
      console.log("Connected:", data);
      setIsConnected(true);
      setSessionId(data.sessionId);

      // 환영 메시지 추가
      const welcomeMessage: Message = {
        id: Date.now().toString(),
        content: data.message,
        role: "assistant",
        timestamp: new Date(),
      };
      setMessages([welcomeMessage]);
    });

    // 메시지 수신
    socket.on("message", (message: Message) => {
      setMessages((prev) => [...prev, message]);
    });

    // 타이핑 상태
    socket.on("typing", (data) => {
      setIsTyping(data.isTyping);
    });

    // 에러 처리
    socket.on("error", (error) => {
      console.error("Socket error:", error);
      const errorMessage: Message = {
        id: Date.now().toString(),
        content: error.message || "오류가 발생했습니다.",
        role: "assistant",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    });

    // 대화 초기화 응답
    socket.on("cleared", (data) => {
      setMessages([
        {
          id: Date.now().toString(),
          content: data.message,
          role: "assistant",
          timestamp: new Date(),
        },
      ]);
    });

    // 연결 해제 이벤트
    socket.on("disconnect", () => {
      setIsConnected(false);
    });

    // 클린업
    return () => {
      socket.disconnect();
    };
  }, []);

  const sendMessage = (content: string) => {
    if (!socketRef.current || !isConnected || !content.trim()) return;

    // 사용자 메시지는 서버에서 에코백으로 받음
    socketRef.current.emit("message", { content });
  };

  const clearChat = () => {
    if (!socketRef.current || !isConnected) return;
    socketRef.current.emit("clear");
  };

  return (
    <div className="bg-white rounded-lg shadow-lg overflow-hidden">
      <div className="border-b px-6 py-4 flex justify-between items-center">
        <div>
          <h2 className="text-lg font-semibold text-gray-800">채팅</h2>
          <p className="text-sm text-gray-500">
            {isConnected ? "연결됨" : "연결 중..."}
            {sessionId && ` • 세션: ${sessionId.slice(0, 8)}...`}
          </p>
        </div>
        <button
          onClick={clearChat}
          className="px-4 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
          disabled={!isConnected}
        >
          대화 초기화
        </button>
      </div>

      <MessageList messages={messages} isTyping={isTyping} />

      <MessageInput onSendMessage={sendMessage} disabled={!isConnected} />
    </div>
  );
};

export default ChatContainer;
