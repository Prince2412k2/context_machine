import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import {
  Plus,
  MessageSquare,
  MoreVertical,
  ChevronDown,
  ChevronRight,
  FileText,
  Minus,
  Eye,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Conversation, Document } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateConversation, deleteConversation } from "@/lib/api";
import { Input } from "@/components/ui/input";

interface ChatSidebarProps {
  conversations: Conversation[] | undefined;
  isLoading: boolean;
  selectedConversation: string | null;
  onSelectConversation: (id: string | null) => void;
  onCreateNewChat: () => void;
  loadedDocuments: Document[];
  selectedDocuments: Document[];
  onSelectedDocumentsChange: (documents: Document[]) => void;
  currentConversation: Conversation | undefined;
  onRemoveDocument: (document: Document) => void;
}

const ChatSidebar = ({
  conversations,
  isLoading,
  selectedConversation,
  onSelectConversation,
  onCreateNewChat,
  loadedDocuments,
  selectedDocuments,
  onSelectedDocumentsChange,
  currentConversation,
  onRemoveDocument,
}: ChatSidebarProps) => {
  const [chatsOpen, setChatsOpen] = useState(true);
  const [docsOpen, setDocsOpen] = useState(true);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const queryClient = useQueryClient();

  const updateConversationMutation = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      updateConversation(id, title),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
  });

  const handleSaveRename = useCallback(
    (convId: string) => {
      if (
        newTitle.trim() &&
        newTitle !== conversations?.find((c) => c.id === convId)?.title
      ) {
        updateConversationMutation.mutate({ id: convId, title: newTitle });
      }
      setRenamingId(null);
    },
    [newTitle, conversations, updateConversationMutation],
  );

  useEffect(() => {
    if (renamingId && newTitle.trim()) {
      const handler = setTimeout(() => {
        handleSaveRename(renamingId);
      }, 3000);

      return () => {
        clearTimeout(handler);
      };
    }
  }, [newTitle, renamingId, handleSaveRename]);

  const deleteConversationMutation = useMutation({
    mutationFn: (id: string) => deleteConversation(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      onSelectConversation(null); // Deselect conversation after deletion
    },
  });

  const handleRenameClick = (conv: Conversation) => {
    setRenamingId(conv.id);
    setNewTitle(conv.title);
  };

  const handleDeleteClick = (convId: string) => {
    deleteConversationMutation.mutate(convId);
  };

  const handleToggleDocument = (doc: Document) => {
    const newSelectedDocuments = selectedDocuments.some((d) => d.id === doc.id)
      ? selectedDocuments.filter((d) => d.id !== doc.id)
      : [...selectedDocuments, doc];
    onSelectedDocumentsChange(newSelectedDocuments);
  };

  const handleRemoveDocument = (doc: Document) => {
    onRemoveDocument(doc);
  };
  return (
    <div className="w-72 border-r border-border bg-card/50 backdrop-blur-sm flex flex-col">
      <div className="p-3 border-b border-border flex-shrink-0">
        <Button
          className="w-full justify-start gap-2"
          size="sm"
          onClick={onCreateNewChat}
        >
          <Plus className="h-4 w-4" />
          New Chat
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2 space-y-2">
          {/* Chats Section */}
          <Collapsible open={chatsOpen} onOpenChange={setChatsOpen}>
            <CollapsibleTrigger asChild>
              <button className="flex items-center justify-between w-full px-3 py-2 rounded-lg hover:bg-secondary/50 transition-colors group">
                <div className="flex items-center gap-2">
                  {chatsOpen ? (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  )}
                  <MessageSquare className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs md:text-sm font-semibold">Chats</span>
                </div>
                <Badge variant="secondary" className="text-xs">
                  {conversations?.length}
                </Badge>
              </button>
            </CollapsibleTrigger>

            <CollapsibleContent className="space-y-1 mt-1">
              {isLoading ? (
                <div className="space-y-2 px-3">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : (
                conversations?.map((conv) => (
                  <div
                    key={conv.id}
                    className={`group w-full text-left px-3 py-3 rounded-lg transition-all duration-200 ${
                      selectedConversation === conv.id
                        ? "bg-secondary shadow-sm"
                        : "hover:bg-secondary/50"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-0.5 h-2 w-2 rounded-full flex-shrink-0 ${
                          selectedConversation === conv.id
                            ? "bg-primary"
                            : "bg-muted-foreground/30"
                        }`}
                      />
                      <div className="flex-1 min-w-0 overflow-hidden w-0">
                        {renamingId === conv.id ? (
                          <Input
                            value={newTitle}
                            onChange={(e) => setNewTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === "Escape") {
                                handleSaveRename(conv.id);
                              }
                            }}
                            className="h-7 text-xs md:text-sm w-full"
                            autoFocus
                          />
                        ) : (
                          <button
                            onClick={() => onSelectConversation(conv.id)}
                            onDoubleClick={() => handleRenameClick(conv)}
                            className="w-full text-left"
                          >
                            <div className="font-medium text-xs md:text-sm truncate text-foreground mb-1">
                              {conv.title}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {conv.created_at}
                            </div>
                          </button>
                        )}
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <MoreVertical className="h-3 w-3" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="bg-popover">
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => handleDeleteClick(conv.id)}
                          >
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                ))
              )}
            </CollapsibleContent>
          </Collapsible>

          {/* Loaded Documents Section */}
          <Collapsible open={docsOpen} onOpenChange={setDocsOpen}>
            <CollapsibleTrigger asChild>
              <button className="flex items-center justify-between w-full px-3 py-2 rounded-lg hover:bg-secondary/50 transition-colors group">
                <div className="flex items-center gap-2">
                  {docsOpen ? (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  )}
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs md:text-sm font-semibold">Loaded Docs</span>
                </div>
                <Badge variant="secondary" className="text-xs">
                  {loadedDocuments.length}
                </Badge>
              </button>
            </CollapsibleTrigger>

            <CollapsibleContent className="space-y-1 mt-1 max-w-full">
              {loadedDocuments.map((doc) => {
                const isSelected = selectedDocuments.some((d) => d.id === doc.id);
                return (
                  <div
                    key={doc.id}
                    className={`flex items-center justify-between space-x-2 px-3 py-2 rounded-lg transition-colors cursor-pointer w-full ${
                      isSelected
                        ? "bg-primary/10"
                        : "hover:bg-secondary/50"
                    }`}
                    onClick={() => handleToggleDocument(doc)}
                  >
                    <div
                      className={`flex-1 text-xs md:text-sm truncate w-0 ${
                        isSelected
                          ? "font-semibold text-primary"
                          : "text-foreground"
                      }`}
                    >
                      {doc.title}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-muted-foreground hover:text-primary flex-shrink-0"
                      onClick={(e) => {
                        e.stopPropagation(); // Prevent toggling selection when removing
                        if (doc.signed_url) {
                          let viewUrl = doc.signed_url;
                          const audioMimeTypes = [
                            'audio/mpeg', // .mp3
                            'audio/wav',  // .wav
                            'audio/ogg',  // .ogg
                            'audio/aac',  // .aac
                            'audio/flac', // .flac
                          ];

                          // Check if it's a DOCX file and use Google Docs Viewer
                          if (doc.mime_type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
                            viewUrl = `https://docs.google.com/gview?url=${encodeURIComponent(doc.signed_url)}&embedded=true`;
                          } else if (audioMimeTypes.includes(doc.mime_type)) {
                            // Audio files can be opened directly by the browser
                            viewUrl = doc.signed_url;
                          }
                          // For other types, default to direct open (browser decides to view or download)
                          window.open(viewUrl, '_blank');
                        } else {
                          console.error('Signed URL not available for view.');
                        }
                      }}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-red-400 hover:text-red-600 flex-shrink-0"
                      onClick={(e) => {
                        e.stopPropagation(); // Prevent toggling selection when removing
                        handleRemoveDocument(doc);
                      }}
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                  </div>
                );
              })}
            </CollapsibleContent>
          </Collapsible>
        </div>
      </ScrollArea>
    </div>
  );
};

export default ChatSidebar;
