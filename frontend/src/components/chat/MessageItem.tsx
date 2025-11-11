import React from 'react';
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Sparkles, User, FileText } from "lucide-react";
import { Message, Document } from "@/lib/types";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import ReactMarkdown from 'react-markdown';

interface MessageItemProps {
  message: Message;
  documents: Document[] | undefined;
}

const MessageItem = ({ message, documents }: MessageItemProps) => {
  return (
    <div
      key={message.id}
      className="animate-in fade-in slide-in-from-bottom-2 duration-500"
    >
      {message.role === "user" ? (
        // User message - right aligned, compact
        <div className="flex justify-end">
          <div className="flex gap-3 max-w-2xl">
            <div className="space-y-2">
              <div className="flex items-baseline gap-2 justify-end">
                <span className="text-xs text-muted-foreground">{new Date(message.created_at).toLocaleTimeString()}</span>
                <span className="text-xs md:text-sm font-semibold">You</span>
              </div>
              <div className="bg-secondary rounded-2xl rounded-tr-sm px-4 py-3 shadow-sm">
                <p className="text-xs md:text-sm leading-relaxed whitespace-pre-wrap">
                  {message.content}
                </p>
              </div>
            </div>
            <Avatar className="h-8 w-8 flex-shrink-0 border border-border">
              <AvatarFallback className="bg-muted">
                <User className="h-4 w-4" />
              </AvatarFallback>
            </Avatar>
          </div>
        </div>
      ) : (
        // AI message - left aligned, with background
        <div className="flex justify-start">
          <div className="flex gap-3 max-w-3xl">
            <Avatar className="h-8 w-8 flex-shrink-0 border border-border">
              <AvatarFallback className="bg-primary/10 text-primary">
                <Sparkles className="h-4 w-4" />
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 space-y-2">
              <div className="flex items-baseline gap-2">
                <span className="text-xs md:text-sm font-semibold">Assistant</span>
                <span className="text-xs text-muted-foreground">{new Date(message.created_at).toLocaleTimeString()}</span>
              </div>
              <div className="bg-card rounded-2xl rounded-tl-sm px-4 py-3 border border-border shadow-sm">
                <div className="prose prose-sm max-w-none text-xs md:text-sm">
                  <ReactMarkdown>
                    {message.content}
                  </ReactMarkdown>
                </div>
                {message.sources && message.sources.length > 0 && (
                  <div className="mt-2 pt-2 border-t">
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="link" size="sm" className="text-xs p-0 h-auto">
                          <FileText className="h-3 w-3 mr-1" />
                          {message.sources.length}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-80">
                        <div className="space-y-2">
                          <h4 className="font-medium leading-none">Sources</h4>
                          <div className="text-xs md:text-sm text-muted-foreground space-y-1">
                            {message.sources.map((sourceHash) => {
                              const sourceDoc = documents?.find(
                                (d) => d.hash === sourceHash
                              );
                              return (
                                <div key={sourceHash} className="truncate">
                                  {sourceDoc?.title || "Unknown source"}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


export { MessageItem };
