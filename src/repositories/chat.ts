import { supabase } from '@/lib/supabase';
import type { ChatMessage, ChatSession, ChatSessionSummary } from '@/types/database';

export async function createChatSession(title?: string): Promise<string> {
  const { data, error } = await supabase
    .from('chat_sessions')
    .insert({ title: title ?? null, messages: [], message_count: 0 })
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

export async function listChatSessions(): Promise<ChatSessionSummary[]> {
  const { data, error } = await supabase
    .from('chat_sessions')
    .select('id, title, updated_at')
    .order('updated_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(`Failed to list chat sessions: ${error.message}`);
  return data as ChatSessionSummary[];
}

export async function getChatSession(id: string): Promise<ChatSession | null> {
  const { data, error } = await supabase
    .from('chat_sessions')
    .select('*')
    .eq('id', id)
    .single();
  if (error && error.code === 'PGRST116') return null;
  if (error) throw new Error(`Failed to get chat session: ${error.message}`);
  return data as ChatSession;
}

export async function deleteChatSession(id: string): Promise<void> {
  const { error } = await supabase
    .from('chat_sessions')
    .delete()
    .eq('id', id);
  if (error) throw new Error(`Failed to delete chat session: ${error.message}`);
}
