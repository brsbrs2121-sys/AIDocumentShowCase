import "server-only";
import { FieldValue, Timestamp, type DocumentData, type DocumentSnapshot } from "firebase-admin/firestore";
import { firebaseAdmin } from "@/lib/firebase/admin";
import { AppError } from "@/lib/errors/app-error";
import type { CitationSource, Conversation, Message } from "@/types/domain";

function iso(value: unknown): string { return value instanceof Timestamp ? value.toDate().toISOString() : new Date(0).toISOString(); }

function mapConversation(snapshot: DocumentSnapshot<DocumentData>): Conversation {
  const data = snapshot.data();
  if (!data) throw new AppError({ code: "CONVERSATION_NOT_FOUND", userMessage: "The conversation was not found.", statusCode: 404 });
  return { id: snapshot.id, userId: String(data.userId), selectedDocumentIds: Array.isArray(data.selectedDocumentIds) ? data.selectedDocumentIds.map(String) : [], title: String(data.title), createdAt: iso(data.createdAt), updatedAt: iso(data.updatedAt) };
}

export async function getOrCreateConversation(options: { conversationId?: string; userId: string; selectedDocumentIds: string[]; question: string }): Promise<Conversation> {
  const collection = firebaseAdmin.firestore().collection("conversations");
  if (options.conversationId) {
    const snapshot = await collection.doc(options.conversationId).get();
    const conversation = mapConversation(snapshot);
    if (conversation.userId !== options.userId) throw new AppError({ code: "CONVERSATION_NOT_FOUND", userMessage: "The conversation was not found.", statusCode: 404 });
    if ([...conversation.selectedDocumentIds].sort().join("|") !== [...options.selectedDocumentIds].sort().join("|")) throw new AppError({ code: "CONVERSATION_DOCUMENTS_CHANGED", userMessage: "Start a new conversation to change selected documents.", statusCode: 409 });
    return conversation;
  }
  const ref = collection.doc();
  await ref.set({ userId: options.userId, selectedDocumentIds: options.selectedDocumentIds, title: options.question.slice(0, 80), createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
  return mapConversation(await ref.get());
}

export async function addMessage(conversationId: string, role: "user" | "assistant", content: string, sources: CitationSource[] = []): Promise<void> {
  const conversation = firebaseAdmin.firestore().collection("conversations").doc(conversationId);
  await conversation.collection("messages").add({ conversationId, role, content, sources, createdAt: FieldValue.serverTimestamp() });
  await conversation.update({ updatedAt: FieldValue.serverTimestamp() });
}

export async function listUserConversations(userId: string): Promise<Conversation[]> {
  const snapshot = await firebaseAdmin.firestore().collection("conversations").where("userId", "==", userId).get();
  return snapshot.docs.map(mapConversation).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getConversationWithMessages(conversationId: string, userId: string): Promise<{ conversation: Conversation; messages: Message[] }> {
  const ref = firebaseAdmin.firestore().collection("conversations").doc(conversationId);
  const conversation = mapConversation(await ref.get());
  if (conversation.userId !== userId) throw new AppError({ code: "CONVERSATION_NOT_FOUND", userMessage: "The conversation was not found.", statusCode: 404 });
  const snapshot = await ref.collection("messages").orderBy("createdAt", "asc").get();
  const messages = snapshot.docs.map((item): Message => {
    const data = item.data();
    return { id: item.id, conversationId, role: data.role === "assistant" ? "assistant" : "user", content: String(data.content), sources: Array.isArray(data.sources) ? data.sources as CitationSource[] : [], createdAt: iso(data.createdAt) };
  });
  return { conversation, messages };
}

export async function deleteConversation(conversationId: string, userId: string): Promise<void> {
  const ref = firebaseAdmin.firestore().collection("conversations").doc(conversationId);
  const conversation = mapConversation(await ref.get());
  if (conversation.userId !== userId) throw new AppError({ code: "CONVERSATION_NOT_FOUND", userMessage: "The conversation was not found.", statusCode: 404 });
  await firebaseAdmin.firestore().recursiveDelete(ref);
}
