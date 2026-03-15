import { supabase } from '@/lib/supabase';
import type { ChatMessage } from '@/types/database';

export async function createChatSession(): Promise<string> {
  const { data, error } = await supabase
    .from('chat_sessions')
    .insert({ messages: [], message_count: 0 })
    .select('id')
    .single();
  if (error) throw new Error(`Failed to create chat session: ${error.message}`);
  return data.id;
}

export async function updateChatSession(
  sessionId: string,
  messages: ChatMessage[],
): Promise<void> {
  const { error } = await supabase
    .from('chat_sessions')
    .update({
      messages,
      message_count: messages.length,
      updated_at: new Date().toISOString(),
    })
    .eq('id', sessionId);
  if (error) throw new Error(`Failed to update chat session: ${error.message}`);
}
