import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MessageSquare, Send, Paperclip } from "lucide-react";
import { Link } from "react-router-dom";
import ChatSidebar from "@/components/chat/ChatSidebar";
import { useIsMobile } from "@/hooks/use-mobile";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Menu } from "lucide-react";
import MessageList from "@/components/chat/MessageList";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AddDocumentDialog } from "@/components/chat/AddDocumentDialog";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/contexts/AuthContext";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getConversations,
  createConversation,
  getMessages,
  getDocuments,
  sendMessage,
  addDocumentToConversation,
  removeDocumentFromConversation,
  apiClient,
} from "@/lib/api";
import { Conversation, Message, Document } from "@/lib/types";

const Chat = () => {
  const [message, setMessage] = useState("");
  const [selectedConversation, setSelectedConversation] = useState<string | null>(
    null
  );
  const [isAddDocDialogOpen, setIsAddDocDialogOpen] = useState(false);
  const [loadedDocuments, setLoadedDocuments] = useState<Document[]>([]);
  const [selectedDocuments, setSelectedDocuments] = useState<Document[]>([]);
  const queryClient = useQueryClient();
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const isMobile = useIsMobile();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const { user } = useAuth();

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  // Fetch or create welcome chat on user login
  useEffect(() => {
    if (selectedConversation) {
      setIsLoadingMessages(true);
      getMessages(selectedConversation).then((data) => {
        setMessages(data);
        setIsLoadingMessages(false);
      });
    }
  }, [selectedConversation]);

  const { data: conversations, isLoading: isLoadingConversations } = useQuery<
    Conversation[]
  >({
    queryKey: ["conversations"],
    queryFn: () => getConversations(),
  });

  const { data: documents, isLoading: isLoadingDocuments } = useQuery<Document[]>({
    queryKey: ["documents"],
    queryFn: () => getDocuments(),
  });

  const currentConversation = conversations?.find(
    (c) => c.id === selectedConversation
  );

  useEffect(() => {
    if (currentConversation && documents) {
      const fullLoadedDocuments = currentConversation.documents
        .map((convDoc) => documents.find((doc) => doc.id === convDoc.id))
        .filter((doc): doc is Document => doc !== undefined);
      setLoadedDocuments(fullLoadedDocuments);
      setSelectedDocuments(fullLoadedDocuments);
    }
  }, [currentConversation, documents]);

  useEffect(() => {
    if (!selectedConversation && conversations && conversations.length > 0) {
      setSelectedConversation(conversations[0].id);
    }
  }, [conversations, selectedConversation]);

  const newConversationMutation = useMutation({
    mutationFn: (title?: string) => createConversation(title),
    onSuccess: (newConvo) => {
      console.log("New conversation created:", newConvo);
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      setSelectedConversation(newConvo.id);
    },
    onError: (error) => {
      console.error("Error creating new conversation:", error);
    },
  });

  const addDocToConvoMutation = useMutation({
    mutationFn: ({ convoId, docId }: { convoId: string; docId: string }) =>
      addDocumentToConversation(convoId, docId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
  });

  const removeDocFromConvoMutation = useMutation({
    mutationFn: ({ convoId, docId }: { convoId: string; docId: string }) =>
      removeDocumentFromConversation(convoId, docId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
  });

  const handleCreateNewChat = () => {
    console.log("New Chat button clicked.");
    newConversationMutation.mutate("New Chat"); // Default title
  };

  const handleSendMessage = async () => {
    if (!message.trim() || !selectedConversation) return;

    const conversationId = selectedConversation;
    const selectedDocumentIds = selectedDocuments.map((doc) => doc.hash);

    const tempId = `temp-${Date.now()}`;
    const userMessage: Message = {
      id: tempId,
      conversation_id: conversationId,
      role: "user",
      content: message,
      created_at: new Date().toISOString(),
    };

    const assistantMessagePlaceholder: Message = {
      id: `assistant-${Date.now()}`,
      conversation_id: conversationId,
      role: "assistant",
      content: "",
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage, assistantMessagePlaceholder]);
    setMessage("");

    await sendMessage(
      conversationId,
      {
        content: message,
        document_ids: selectedDocumentIds,
        role: "user",
        conversation_id: conversationId,
      },
      (data) => {
        if (data.type === "stream") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMessagePlaceholder.id
                ? { ...m, content: m.content + data.data }
                : m
            )
          );
        } else if (data.type === "final") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMessagePlaceholder.id
                ? { ...m, sources: data.sources }
                : m
            )
          );
          queryClient.invalidateQueries({
            queryKey: ["messages", conversationId],
          });
        }
      }
    );
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleAddDocuments = (docs: Document[]) => {
    if (!selectedConversation) return;
    docs.forEach((doc) => {
      console.log("Adding document to conversation:", { docId: doc.id, docHash: doc.hash });
      addDocToConvoMutation.mutate({
        convoId: selectedConversation,
        docId: doc.id,
      });
    });
  };

  const handleRemoveDocument = (doc: Document) => {
    if (!selectedConversation) return;
    removeDocFromConvoMutation.mutate({
      convoId: selectedConversation,
      docId: doc.id,
    });
  };

  const availableDocuments = documents?.filter(
    (doc) => !loadedDocuments.some((loadedDoc) => loadedDoc.id === doc.id)
  );

  return (

    <Sheet open={isSidebarOpen} onOpenChange={setIsSidebarOpen}>

      <div className="h-screen flex bg-background">

        {/* Sidebar */}

        {!isMobile ? (

          <div className="w-72 flex-shrink-0 border-r border-border">

            <ChatSidebar

              conversations={conversations}

              isLoading={isLoadingConversations}

              selectedConversation={selectedConversation}

              onSelectConversation={setSelectedConversation}

              onCreateNewChat={handleCreateNewChat}

              loadedDocuments={loadedDocuments}

              onLoadedDocumentsChange={setLoadedDocuments}

              selectedDocuments={selectedDocuments}

              onSelectedDocumentsChange={setSelectedDocuments}

              currentConversation={currentConversation}

              onRemoveDocument={handleRemoveDocument}

            />

          </div>

        ) : (

          <SheetContent side="left" className="p-0 w-72 flex-shrink-0">

            <ChatSidebar

              conversations={conversations}

              isLoading={isLoadingConversations}

              selectedConversation={selectedConversation}

              onSelectConversation={(convoId) => {

                setSelectedConversation(convoId);

                setIsSidebarOpen(false); // Close sidebar on selection

              }}

              onCreateNewChat={() => {

                handleCreateNewChat();

                setIsSidebarOpen(false); // Close sidebar on new chat

              }}

              loadedDocuments={loadedDocuments}

              onLoadedDocumentsChange={setLoadedDocuments}

              selectedDocuments={selectedDocuments}

              onSelectedDocumentsChange={setSelectedDocuments}

              currentConversation={currentConversation}

              onRemoveDocument={handleRemoveDocument}

            />

          </SheetContent>

        )}



        {/* Main Chat Area */}

        <div className="flex-1 flex flex-col min-w-0">

          {/* Header */}

          <header className="border-b border-border px-4 py-3 flex-shrink-0 md:px-6">

            <div className="flex items-center justify-between">

              <div className="flex items-center gap-3">

                {isMobile && (

                  <SheetTrigger asChild>

                    <Button

                      variant="ghost"

                      size="icon"

                      className="h-8 w-8"

                      onClick={() => setIsSidebarOpen(true)}

                    >

                      <Menu className="h-4 w-4" />

                    </Button>

                  </SheetTrigger>

                )}

                <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">

                  <MessageSquare className="h-4 w-4 text-primary" />

                </div>

                <div>

                  <h1 className="text-sm font-semibold">

                    {currentConversation?.title || "New Conversation"}

                  </h1>

                </div>

              </div>

              <div className="flex items-center gap-2">

                <ThemeToggle />

                <Link to="/files">

                  <Button variant="outline" size="sm">

                    Manage Files

                  </Button>

                </Link>

                <Button variant="outline" size="sm" onClick={handleLogout}>

                  Logout

                </Button>

              </div>

            </div>

          </header>



          {/* Messages */}

          <MessageList

            messages={messages}

            isLoading={isLoadingMessages}

            documents={documents}

          />



          {/* Input Area */}

          <div className="border-t border-border p-4 flex-shrink-0 bg-background">

            <div className="max-w-4xl mx-auto space-y-3">

              {/* Input */}

              <div className="relative">

                <Textarea

                  placeholder="Ask about your documents..."

                  value={message}

                  onChange={(e) => setMessage(e.target.value)}

                  onKeyDown={handleKeyDown}

                  className="min-h-[60px] max-h-[200px] pr-24 resize-none no-scrollbar"

                  rows={1}

                />

                <div className="absolute bottom-2 right-2 flex items-center gap-1">

                  <Button

                    variant="ghost"

                    size="icon"

                    className="h-8 w-8"

                    onClick={() => setIsAddDocDialogOpen(true)}

                  >

                    <Paperclip className="h-4 w-4" />

                  </Button>

                  <Button

                    onClick={handleSendMessage}

                    size="icon"

                    className="h-8 w-8"

                    disabled={!message.trim()}

                  >

                    <Send className="h-4 w-4" />

                  </Button>

                </div>

              </div>



              <p className="text-xs text-muted-foreground text-center">

                Press Enter to send, Shift+Enter for new line

              </p>

            </div>

          </div>

        </div>

        <AddDocumentDialog

          isOpen={isAddDocDialogOpen}

          onClose={() => setIsAddDocDialogOpen(false)}

          onAddDocuments={handleAddDocuments}

          allDocuments={availableDocuments}

        />

      </div>

    </Sheet>

  );


};

export default Chat;
