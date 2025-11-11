import { Message } from "@/lib/types";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Sparkles } from "lucide-react";

interface StreamingMessageProps {
  message: Message;
}

const StreamingMessage = ({ message }: StreamingMessageProps) => {
  return (
    <div className="flex justify-start">
      <div className="flex gap-3 max-w-3xl">
        <Avatar className="h-8 w-8 flex-shrink-0 border border-border">
          <AvatarFallback className="bg-primary/10 text-primary">
            <Sparkles className="h-4 w-4" />
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 space-y-2">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-semibold">Assistant</span>
            <span className="text-xs text-muted-foreground">
              {new Date(message.created_at).toLocaleTimeString()}
            </span>
          </div>
          <div className="bg-card rounded-2xl rounded-tl-sm px-4 py-3 border border-border shadow-sm">
            <div className="prose prose-sm max-w-none">
              <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                {message.content}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StreamingMessage;
