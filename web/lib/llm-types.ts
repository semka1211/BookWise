
export interface LlmMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface PendingDeletion {
  bookId: number;
  title: string;
  author: string;
  year: number | null;
}

export interface GenerateAnswerResult {
  answer: string;
  pendingDeletion: PendingDeletion | null;
}
