import React, { useState, KeyboardEvent } from "react";

interface MessageInputProps {
  onSendMessage: (message: string) => void;
  disabled?: boolean;
}

const MessageInput: React.FC<MessageInputProps> = ({
  onSendMessage,
  disabled,
}) => {
  const [message, setMessage] = useState("");

  const handleSend = () => {
    if (message.trim() && !disabled) {
      onSendMessage(message);
      setMessage("");
    }
  };

  const handleKeyPress = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="border-t px-6 py-4">
      <div className="flex space-x-4">
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder={
            disabled
              ? "연결 중..."
              : "메시지를 입력하세요... (Shift+Enter로 줄바꿈)"
          }
          disabled={disabled}
          className="flex-1 resize-none rounded-lg border border-gray-300 px-4 py-2 focus:outline-none focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
          rows={2}
        />
        <button
          onClick={handleSend}
          disabled={disabled || !message.trim()}
          className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
        >
          전송
        </button>
      </div>

      <div className="mt-2 flex flex-wrap gap-2">
        <span className="text-xs text-gray-500">예시 질문:</span>
        {[
          "해피톡이란 무엇인가요?",
          "채팅 상담을 시작하는 방법은?",
          "상담원 관리는 어떻게 하나요?",
          "리포트는 어떻게 확인하나요?",
        ].map((example, index) => (
          <button
            key={index}
            onClick={() => setMessage(example)}
            disabled={disabled}
            className="text-xs px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors disabled:cursor-not-allowed"
          >
            {example}
          </button>
        ))}
      </div>
    </div>
  );
};

export default MessageInput;
