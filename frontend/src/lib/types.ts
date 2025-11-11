export interface Document {
  id: string;
  title: string;
  created_at: string;
  owner_id: string;
  mime_type: string;
  hash: string;
  signed_url?: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  created_at: string;
  sources?: string[];
}

export interface Conversation {
  id: string;
  title: string;
  created_at: string;
  user_id: string;
  documents: Document[];
}

export interface MessageStreamData {
  type: 'stream' | 'final';
  data: string;
  sources?: string[]; // Only present for type 'final'
}

export enum FileStage {
  VALIDATION = "validation",
  PARSING = "parsing",
  EMBEDDING = "embedding",
  SAVING = "saving",
  FINISHED = "finished",
}

export enum FileStatus {
  PENDING = "pending",
  SUCCESS = "success",
  FAILED = "failed",
}

export interface FileStreamResponse {
  file_name: string;
  stage: FileStage;
  status: FileStatus;
  message?: string;
  text?: string; // Only present during parsing stage
}