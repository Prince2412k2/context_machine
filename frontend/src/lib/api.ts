import axios from 'axios';
import { supabase } from './supabaseClient';
import { Message, MessageStreamData, FileStreamResponse } from './types';

export const apiClient = axios.create({
  baseURL: 'http://localhost:8000',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add the Authorization header
apiClient.interceptors.request.use(async (config) => {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

export const createConversation = async (title?: string) => {
  const response = await apiClient.post('/chat', { title });
  return response.data;
};

export const updateConversation = async (conversationId: string, title: string) => {
  const response = await apiClient.put(`/chat/${conversationId}`, { title });
  return response.data;
};

export const deleteConversation = async (conversationId: string) => {
  const response = await apiClient.delete(`/chat/${conversationId}`);
  return response.data;
};

export const sendMessage = async (
  conversationId: string,
  msg: { content: string; document_ids: string[] },
  onMessage: (data: MessageStreamData) => void
) => {
  const { data: { session } } = await supabase.auth.getSession();
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };
  if (session?.access_token) {
    headers.Authorization = `Bearer ${session.access_token}`;
  }

  const response = await fetch(`http://localhost:8000/ask?convo_id=${conversationId}`, {
    method: 'POST',
    headers: headers,
    body: JSON.stringify(msg),
  });

  if (!response.body) return;

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value, { stream: true });
    const lines = chunk.split('\n\n').filter(line => line.startsWith('data: '));

    for (const line of lines) {
      const json = line.replace('data: ', '');
      try {
        const data: MessageStreamData = JSON.parse(json);
        onMessage(data);
      } catch (error) {
        console.error('Failed to parse message:', json);
      }
    }
  }
};

export const getMessages = async (conversationId: string): Promise<Message[]> => {
  console.log("Calling getMessages for conversationId:", conversationId);
  const response = await apiClient.get(`/chat/${conversationId}/messages`);
  return response.data;
};

export const uploadFiles = async (files: File[], onProgress: (progress: FileStreamResponse) => void) => {
  const formData = new FormData();
  files.forEach(file => {
    formData.append("files", file);
  });

  const { data: { session } } = await supabase.auth.getSession();
  const headers: HeadersInit = {};
  if (session?.access_token) {
    headers.Authorization = `Bearer ${session.access_token}`;
  }

  const response = await fetch(`http://localhost:8000/doc/upload`, {
    method: 'POST',
    headers: headers,
    body: formData,
  });

  if (!response.body) return;

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value, { stream: true });
    const lines = chunk.split('\n\n').filter(line => line.startsWith('data: '));

    for (const line of lines) {
      const json = line.replace('data: ', '');
      try {
        const progress: FileStreamResponse = JSON.parse(json);
        onProgress(progress);
      } catch (error) {
        console.error('Failed to parse progress update:', json);
      }
    }
  }
};

export const getDocuments = async () => {
  const response = await apiClient.get(`/docs/get`);
  return response.data;
};

export const addDocumentToConversation = async (conversationId: string, documentId: string) => {
  const response = await apiClient.post(`/chat/${conversationId}/document/${documentId}`);
  return response.data;
};

export const removeDocumentFromConversation = async (conversationId: string, documentId: string) => {
  const response = await apiClient.delete(`/chat/${conversationId}/document/${documentId}`);
  return response.data;
};

export const getConversations = async () => {
  const response = await apiClient.get(`/chats`);
  return response.data;
};
