import { useState } from "react";

export function useChat() {
  const [messages, setMessages] = useState<string[]>([]);

  // TODO: implement chat state management
  return { messages };
}
