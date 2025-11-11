import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Sparkles } from "lucide-react";
import { Message, Document } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";
import { useRef, useEffect } from "react";
import { MessageItem } from "./MessageItem";

interface MessageListProps {
  messages: Message[] | undefined;
  isLoading: boolean;
  documents: Document[] | undefined;
}

const MessageList = ({ messages, isLoading, documents }: MessageListProps) => {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  return (
    <ScrollArea className="flex-1 bg-muted/20">
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
          {isLoading && !messages?.length ? (
            <div className="space-y-4">
              <div className="flex items-start space-x-4">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-[200px]" />
                  <Skeleton className="h-4 w-[250px]" />
                </div>
              </div>
              <div className="flex items-start justify-end space-x-4">
                <div className="space-y-2 text-right">
                  <Skeleton className="h-4 w-[150px] ml-auto" />
                  <Skeleton className="h-4 w-[200px] ml-auto" />
                </div>
                <Skeleton className="h-10 w-10 rounded-full" />
              </div>
              <div className="flex items-start space-x-4">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-[220px]" />
                  <Skeleton className="h-4 w-[180px]" />
                </div>
              </div>
            </div>
          ) : messages && messages.length === 0 ? (
            <div className="flex items-center justify-center h-[calc(100vh-300px)]">
              <div className="text-center space-y-4 max-w-md">
                <div className="mx-auto w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                  <Sparkles className="h-8 w-8 text-primary" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-base md:text-lg font-semibold">Start a conversation</h3>
                  <p className="text-xs md:text-sm text-muted-foreground">
                    Upload documents and ask questions to get instant, context-aware answers
                  </p>
                </div>
              </div>
            </div>
          ) : (
            messages?.map((message) => (
              <MessageItem key={message.id} message={message} documents={documents} />
            ))
          )}
        <div ref={messagesEndRef} />
        </div>
      <ScrollBar />
    </ScrollArea>
  );
};

export default MessageList;